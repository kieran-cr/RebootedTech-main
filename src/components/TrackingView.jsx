import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import logo from './logo.png';

const TrackingView = ({ order: initialOrder, onBack, onBook }) => {
    const [order, setOrder] = useState(initialOrder);

    useEffect(() => {
        const poll = setInterval(async () => {
            try {
                const res = await fetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/orders/track/${encodeURIComponent(order.id)}`);
                if (!res.ok) return;
                const updated = await res.json();
                if (updated && JSON.stringify(updated) !== JSON.stringify(order)) {
                    setOrder(updated);
                }
            } catch (err) {
                console.error("Polling failed:", err);
            }
        }, 10000); // 10s poll
        return () => clearInterval(poll);
    }, [order.id, order]);
    const steps = [
        { label: 'Request Received', status: 'completed' },
        { label: 'In Queue', status: 'pending' },
        { label: 'In Progress', status: 'pending' },
        { label: 'Awaiting Collection', status: 'pending' },
    ];

    // Map order status to steps
    const getStatusIndex = (status) => {
        if (status === 'Pending Approval') return 0;
        if (['In Queue'].includes(status)) return 1;
        if (['In Progress', 'Awaiting Parts', 'Awaiting Approval', 'Board Repair'].includes(status)) return 2;
        if (['Fixed', 'Awaiting Collection'].includes(status)) return 3;
        return 0;
    };

    const currentIndex = getStatusIndex(order.status);

    const [selectedImg, setSelectedImg] = useState(null);

    return (
        <div className="container animate-fade-in">
            {/* Lightbox / Full Screen Preview */}
            {selectedImg && (
                <div
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background: 'rgba(15, 23, 42, 0.98)',
                        backdropFilter: 'blur(20px)',
                        zIndex: 4000,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '2rem',
                        cursor: 'zoom-out'
                    }}
                    onClick={() => setSelectedImg(null)}
                >
                    <img
                        src={selectedImg}
                        alt="Enlarged Repair"
                        style={{
                            maxWidth: '100%',
                            maxHeight: '90vh',
                            borderRadius: '12px',
                            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)',
                            animation: 'scale-up 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)'
                        }}
                    />
                    <button
                        style={{
                            position: 'absolute',
                            top: '2rem',
                            right: '2rem',
                            background: 'white',
                            border: 'none',
                            borderRadius: '50%',
                            width: '44px',
                            height: '44px',
                            fontSize: '1.2rem',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)'
                        }}
                        onClick={(e) => { e.stopPropagation(); setSelectedImg(null); }}
                    >
                        ✕
                    </button>
                </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                <button onClick={onBack} className="btn" style={{ color: 'var(--text-muted)', padding: '0.5rem 0' }}>
                    ← Back to home
                </button>
                <img src={logo} alt="Rebooted Tech Logo" className="logo-glow" style={{ height: '40px' }} />
            </div>

            <div className="glass" style={{ padding: '3rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '3rem' }}>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
                            <h2 style={{ fontSize: '2.5rem', margin: 0 }}>Repair Status</h2>
                        </div>
                        <p style={{ color: 'var(--text-muted)', fontSize: '1.1rem' }}>
                            Order ID: <span style={{ color: 'var(--primary)', fontWeight: '700' }}>{order.id}</span>
                        </p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>Estimated Cost</div>
                        <div style={{ fontSize: '2.5rem', fontWeight: '800', color: 'var(--text-main)' }}>£{order.price || 0}</div>
                    </div>
                </div>

                {order.status === 'Pending validation' && <p role="status">Booking request received and pending validation. Please wait for our WhatsApp confirmation before attending.</p>}
                {order.status === 'Declined' && <div role="status"><h3>Booking declined</h3><p>Suggested alternative: {order.alternative}. Please contact us or submit a new booking request. This time is not confirmed.</p></div>}
                {/* Content Grid: Checklist & Photo/QR */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '3rem', marginTop: '1rem' }}>

                    {/* Left: Progress Tracking */}
                    <div style={{ position: 'relative', padding: '1rem 0' }}>
                        <div style={{
                            position: 'absolute',
                            left: '20px',
                            top: '0',
                            bottom: '0',
                            width: '4px',
                            background: 'var(--border)',
                            borderRadius: '2px'
                        }}>
                            <div style={{
                                height: order.status === 'Pending Approval' ? '0%' : `${(currentIndex / (steps.length - 1)) * 100}%`,
                                width: '100%',
                                background: 'var(--primary)',
                                transition: 'height 1s ease-in-out'
                            }} />
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4rem' }}>
                            {steps.map((step, index) => {
                                const isCompleted = index <= currentIndex;
                                const isActive = index === currentIndex;

                                return (
                                    <div key={step.label} style={{ display: 'flex', alignItems: 'center', gap: '2rem', position: 'relative' }}>
                                        <div style={{
                                            width: '44px',
                                            height: '44px',
                                            borderRadius: '50%',
                                            background: isCompleted ? 'var(--primary)' : 'white',
                                            border: isCompleted ? 'none' : '4px solid var(--border)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            zIndex: 2,
                                            boxShadow: isActive ? '0 0 20px rgba(255, 107, 0, 0.2)' : 'none'
                                        }}>
                                            {isCompleted && (
                                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                                    <polyline points="20 6 9 17 4 12"></polyline>
                                                </svg>
                                            )}
                                        </div>
                                        <div style={{ flex: 1 }}>
                                            <h3 style={{ color: isCompleted ? 'var(--text-main)' : 'var(--text-muted)', marginBottom: '4px', fontSize: '1.1rem' }}>{step.label}</h3>
                                            {isActive && (
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                                                    <div style={{ background: '#fff7ed', color: '#c2410c', padding: '2px 8px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: '800', display: 'inline-block', width: 'fit-content' }}>
                                                        LIVE UPDATING
                                                    </div>
                                                    {/* Show specific status if it's more detailed than the step label */}
                                                    {order.status !== step.label && order.status !== 'Pending Approval' && (
                                                        <div style={{ fontSize: '0.9rem', color: 'var(--primary)', fontWeight: '700' }}>
                                                            Current Stage: {order.status}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Right: Technical Checklist & Digital Receipt */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>


                        {/* Repair Gallery */}
                        {order.gallery && order.gallery.length > 0 && (
                            <div className="glass" style={{ padding: '2rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                                    <h4 style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)', letterSpacing: '0.05em' }}>REPAIR PROGRESS GALLERY</h4>
                                    <div style={{ fontSize: '0.7rem', background: 'var(--bg-subtle)', padding: '4px 8px', borderRadius: '4px', opacity: 0.6 }}>{order.gallery.length} PHOTOS</div>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: '1rem' }}>
                                    {order.gallery.map((img, idx) => (
                                        <div
                                            key={idx}
                                            style={{
                                                aspectRatio: '1',
                                                borderRadius: '12px',
                                                overflow: 'hidden',
                                                border: '2px solid var(--border)',
                                                cursor: 'zoom-in',
                                                transition: 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), border-color 0.3s'
                                            }}
                                            className="gallery-item-hover"
                                            onClick={() => setSelectedImg(img)}
                                        >
                                            <img src={img} alt="Repair" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                        </div>
                                    ))}
                                </div>
                                <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '1rem', textAlign: 'center' }}>Tap an image for high-detail view</p>
                            </div>
                        )}

                        {/* Digital QR Receipt */}
                        <div className="glass" style={{ padding: '2rem', textAlign: 'center', border: '2px dashed var(--border)' }}>
                            <div style={{ marginBottom: '1.5rem', fontWeight: '700', fontSize: '0.8rem', color: 'var(--text-muted)' }}>SECURE COLLECTION PASS</div>
                            <div style={{
                                width: '130px',
                                height: '130px',
                                margin: '0 auto 1.5rem',
                                background: 'white',
                                padding: '10px',
                                borderRadius: '12px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                boxShadow: '0 10px 25px rgba(0,0,0,0.1)'
                            }}>
                                <QRCodeSVG
                                    value={`ID: ${order.id}\nCustomer: ${order.customer}\nDevice: ${order.device}\nIssue: ${order.issue}`}
                                    size={110}
                                    level="H"
                                    includeMargin={false}
                                />
                            </div>
                            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Scan at the bench for instant identification</p>
                        </div>

                        {/* Review Prompt */}
                        {['Fixed', 'Awaiting Collection', 'Collected'].includes(order.status) && (
                            <div className="glass" style={{ padding: '2rem', background: 'var(--primary)', color: 'white', textAlign: 'center' }}>
                                <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>⭐ ⭐ ⭐ ⭐ ⭐</div>
                                <h4 style={{ marginBottom: '0.5rem' }}>Happy with our service?</h4>
                                <p style={{ fontSize: '0.8rem', opacity: 0.9, marginBottom: '1rem' }}>Help Rebooted Tech grow by leaving us a review!</p>
                                <button className="btn" style={{ background: 'white', color: 'var(--primary)', fontWeight: '700', fontSize: '0.8rem' }}>Leave a Review</button>
                            </div>
                        )}

                    </div>
                </div>

                <div style={{ marginTop: '4rem', paddingTop: '3rem', borderTop: '1px solid var(--border)', textAlign: 'center', display: 'flex', justifyContent: 'center', gap: '1rem' }}>
                    <button className="btn" onClick={onBack} style={{ border: '1px solid var(--border)' }}>
                        Return Home
                    </button>
                    <button className="btn btn-primary" onClick={onBook}>
                        Book Another Repair
                    </button>
                </div>
            </div>
        </div>
    );
};

export default TrackingView;
