import { useParams } from 'react-router-dom';

import React, { useState, useEffect } from 'react';
import TrackingView from './TrackingView';
import logo from './logo.png';

const urlBase64ToUint8Array = (base64String) => {
    if (!base64String) throw new Error("Invalid VAPID key: Key is empty or undefined");
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding)
        .replace(/-/g, '+')
        .replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
};

const StatusPage = () => {
    const { id } = useParams();
    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [isSubscribed, setIsSubscribed] = useState(false);

    useEffect(() => {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.ready.then(async (reg) => {
                const sub = await reg.pushManager.getSubscription();
                if (sub) setIsSubscribed(true);
            });
        }
    }, [id]);

    const handleSubscribe = async () => {
        if (!('serviceWorker' in navigator)) {
            alert('Push notifications are not supported in this browser.');
            return;
        }

        if (!('PushManager' in window)) {
            alert('Push notifications (PushManager) are not supported in this browser.');
            return;
        }

        try {
            const reg = await navigator.serviceWorker.ready;

            const vapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
            if (!vapidKey) {
                console.error("Missing VITE_VAPID_PUBLIC_KEY. Please add it to your environment variables.");
                // Fail silently or with a specific message rather than crashing
                throw new Error("Push notification configuration is missing (VAPID Key).");
            }

            // Check specifically for Safari iOS/macOS which requires user gesture on "install" or specific OS versions
            const sub = await reg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(vapidKey)
            });

            await fetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/subscribe`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    orderId: id,
                    endpoint: sub.endpoint,
                    keys: sub.toJSON().keys
                })
            });

            setIsSubscribed(true);
            alert("Notifications enabled! We'll update you here.");
        } catch (err) {
            console.error("Failed to subscribe:", err);
            // Specific error handling for Safari
            if (err.name === 'NotAllowedError') {
                alert("You blocked notifications. Please check your browser settings (Settings > Websites > Notifications).");
            } else {
                alert(`Could not enable notifications: ${err.message}`);
            }
        }
    };


    useEffect(() => {
        if (!id) return;

        let isMounted = true;
        const fetchOrder = async () => {
            // Reset loading state on ID change
            setLoading(true);
            setError(null);

            try {
                const res = await fetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/orders/track/${id}`);
                if (res.ok) {
                    const data = await res.json();
                    if (isMounted) {
                        setOrder(data);
                        // Auto-request notifications
                        if (!isSubscribed && 'serviceWorker' in navigator) {
                            setTimeout(() => {
                                handleSubscribe().catch(e => console.log("Auto-sub blocked:", e));
                            }, 1000);
                        }
                    }
                } else {
                    if (isMounted) setError('Order not found');
                }
            } catch (err) {
                if (isMounted) setError('Failed to load order');
            } finally {
                if (isMounted) setLoading(false);
            }
        };
        fetchOrder();

        return () => { isMounted = false; };
    }, [id]);

    if (loading) return (
        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            <div className="animate-spin" style={{ display: 'inline-block', fontSize: '2rem', marginBottom: '1rem' }}>⏳</div>
            <p>Loading repair status...</p>
        </div>
    );

    if (error || !order) return (
        <div style={{ padding: '3rem', textAlign: 'center' }}>
            <h2>❌ Invalid Order ID</h2>
            <p>We couldn't find a repair with ID: <b>{id}</b></p>
            <Link to="/" className="btn btn-primary" style={{ marginTop: '1rem', display: 'inline-block' }}>Go Home</Link>
        </div>
    );

    return (
        <>
            <div style={{ position: 'fixed', bottom: '2rem', left: '2rem', zIndex: 1000 }}>
                {!isSubscribed && order && (
                    <button
                        onClick={handleSubscribe}
                        className="btn btn-primary"
                        style={{
                            boxShadow: '0 4px 12px rgba(37, 99, 235, 0.4)',
                            borderRadius: '30px',
                            padding: '0.75rem 1.5rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            fontSize: '0.9rem'
                        }}
                    >
                        <span>🔔</span> Enable Updates
                    </button>
                )}
            </div>
            <TrackingView
                order={order}
                onBack={() => window.location.href = '/'} // Fallback to simple navigation
                onBook={() => window.location.href = '/booking'}
            />
        </>
    );
};

export default StatusPage;
