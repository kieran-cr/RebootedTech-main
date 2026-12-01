import { isLongOrderReference } from '../shared/references';
import { checkedFetch } from './lib/api';
import React, { useState, useEffect } from 'react';
import LandingPage from './components/LandingPage';
import TrackingView from './components/TrackingView';
import AdminDashboard from './components/AdminDashboard';
import ChatWidget from './components/ChatWidget';
import BookingView from './components/BookingView';
import AdminLogin from './components/AdminLogin';
import CustomerPortal from './components/CustomerPortal';
import StandaloneComms from './components/StandaloneComms';
import LocationsServicesPage from './components/LocationsServicesPage';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

// Generate collision-safe IDs: prefix + timestamp component + random hex
const generateId = (prefix = 'RT') => {
    const ts = Date.now().toString(36).slice(-4).toUpperCase();
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `${prefix}${ts}${rand}`;
};

function App() {
    const [view, setView] = useState(() => {
        const path = window.location.pathname;
        if (path === '/admin') return 'admin-login';
        if (path === '/booking') return 'booking';
        if (path === '/portal') return 'customer-portal';
        if (path === '/locations') return 'locations';
        if (path === '/support-inbox') return 'standalone-comms';
        return 'landing';
    });
    const [currentOrder, setCurrentOrder] = useState(null);
    const [notifications, setNotifications] = useState([]);
    const [orders, setOrders] = useState([]);
    const [bookingRequests, setBookingRequests] = useState([]);
    const [quotes, setQuotes] = useState([]);
    const [darkMode, setDarkMode] = useState(() => localStorage.getItem('rebooted_darkMode') === 'true');
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [currentUser, setCurrentUser] = useState(null);
    const [mustChangePassword, setMustChangePassword] = useState(true);
    const [isAuthChecked, setIsAuthChecked] = useState(false);
    const [chatMessages, setChatMessages] = useState([
        { id: 1, text: "Hi! How can we help you with your repair today?", isBot: true, timestamp: new Date().toLocaleTimeString() }
    ]);
    const [businessSettings, setBusinessSettings] = useState({
        smsNumber: '07700 900555',
        companyName: 'Rebooted Tech',
        companyAddress: 'Unit 4, Tech Plaza, London, UK',
        twilioSid: import.meta.env.VITE_TWILIO_SID || '',
        twilioAuthToken: import.meta.env.VITE_TWILIO_AUTH_TOKEN || '',
        twilioNumber: import.meta.env.VITE_TWILIO_NUMBER || '',
        smsPresets: [
            { id: 1, label: 'Repair Started', text: "Hi, your repair has started! We'll keep you posted." },
            { id: 2, label: 'Ready for Collection', text: "Good news! Your device is fixed and ready for collection." },
            { id: 3, label: 'Waiting for Parts', text: "We're waiting for a part to arrive. Expected tomorrow." },
            { id: 4, label: 'Urgent Call', text: "A technician found additional issues. Please call us." }
        ]
    });

    // --- AUTH RESTORATION ---
    useEffect(() => {
        const savedView = localStorage.getItem('rebooted_view');
        const savedUser = localStorage.getItem('rebooted_user');
        const savedAuth = localStorage.getItem('rebooted_auth');
        const savedToken = localStorage.getItem('rebooted_token');

        if (savedAuth === 'true' && savedUser && savedToken) {
            try {
                let parsedUser = JSON.parse(savedUser);
                // Handle legacy structure
                if (parsedUser.user && parsedUser.success) {
                    parsedUser = parsedUser.user;
                }
                setIsAuthenticated(true);
                setCurrentUser(parsedUser);
                setMustChangePassword(parsedUser.mustChangePassword === true);
                
                // If user lands directly on a specific route, respect it.
                // Otherwise, restore their previous view or default to admin.
                const path = window.location.pathname;
                if (path === '/' || path === '/admin') {
                    setView(savedView || 'admin');
                }
            } catch (err) {
                console.error("Failed to restore auth:", err);
                localStorage.clear();
            }
        }
        setIsAuthChecked(true);
    }, []);

    useEffect(() => {
        document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
        localStorage.setItem('rebooted_darkMode', darkMode);
    }, [darkMode]);

    useEffect(() => {
        const routes = {
            landing: '/',
            'admin-login': '/admin',
            admin: '/admin',
            booking: '/booking',
            'customer-portal': '/portal',
            locations: '/locations',
            'standalone-comms': '/support-inbox'
        };
        const targetPath = routes[view] || '/';
        if (window.location.pathname !== targetPath) {
            window.history.pushState({}, '', targetPath);
        }
    }, [view]);

    const [inventory, setInventory] = useState([]);
    const [portalSignups, setPortalSignups] = useState([]);

    // --- TRACKING LOGIC (Public) ---
    const handleTrackOrder = async (input) => {
        const query = input.toUpperCase().trim();
        if (!query) return;

        try {
            const res = await checkedFetch(`${API_BASE}/orders/track/${query}`);
            if (res.ok) {
                const orderData = await res.json();
                setCurrentOrder(orderData);
                setView('tracking');
            } else {
                // Try booking request if not found in orders
                // Note: The backend track endpoint might handle both? 
                // If not, we fall back to searching bookingRequests locally or via another endpoint.
                // For now, assuming track endpoint covers main orders.
                // We'll check local bookingRequests as fallback for "Pending" ones if needed, 
                // but ideally backend handles it.

                // Fallback to local booking requests (publicly visible subset?)
                // Actually, bookingRequests are protected data usually. 
                // Let's assume the user only tracks Confirmed orders via API.
                // If 404, show alert.

                // Check local match in pending requests if we have them? 
                // No, we shouldn't have them if not auth.

                alert('Reference ID not found. Please check your number.');
            }
        } catch (err) {
            console.error("Tracking error:", err);
            alert("Unable to track order. Please try again.");
        }
    };

    // --- DATA FETCHING (Protected) ---
    const [isLoading, setIsLoading] = useState(false);
    const [dataError, setDataError] = useState('');
    const [bookingListState, setBookingListState] = useState('loading');
    const [lastSynced, setLastSynced] = useState(null);
    const fetching = React.useRef(false);
    const bookingRevision = React.useRef(0);

    const extractArrayPayload = (payload) => {
        if (Array.isArray(payload)) return payload;
        if (payload && Array.isArray(payload.data)) return payload.data;
        return [];
    };

    const extractObjectPayload = (payload) => {
        if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
            if (payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)) {
                return payload.data;
            }
            return payload;
        }
        return null;
    };

    // --- DATA FETCHING (Protected) ---
    const fetchData = async () => {
        if (!isAuthenticated || fetching.current) return;
        fetching.current = true;
        setIsLoading(true);
        const token = localStorage.getItem('rebooted_token');
        if (!token) {
            setIsLoading(false);
            fetching.current = false;
            return;
        }

        const headers = { 'Authorization': `Bearer ${token}` };

        try {
            // Publish bookings as soon as their own response arrives.
            const refreshBookings = async () => {
                const revision = bookingRevision.current;
                try {
                    const response = await fetch(`${API_BASE}/booking-requests`, { headers, signal: AbortSignal.timeout(20000) });
                    if (response.ok) {
                        const payload = await response.json();
                        const rows = Array.isArray(payload) ? payload : payload?.data;
                        if (!Array.isArray(rows)) throw new Error('Invalid booking list');
                        if (localStorage.getItem('rebooted_token') === token && revision === bookingRevision.current) {
                            setBookingRequests(rows);
                            setBookingListState('ready');
                        }
                    } else if (localStorage.getItem('rebooted_token') === token) setBookingListState('error');
                    return response;
                } catch {
                    if (localStorage.getItem('rebooted_token') === token) setBookingListState('error');
                    return { ok: false };
                }
            };
            // Wait for every request so a failed endpoint cannot start overlapping refreshes.
            const [ordersRes, bookingsRes, quotesRes, invRes, settingsRes] = await Promise.allSettled([
                fetch(`${API_BASE}/orders`, { headers }),
                refreshBookings(),
                fetch(`${API_BASE}/quotes`, { headers }),
                fetch(`${API_BASE}/inventory`, { headers }),
                fetch(`${API_BASE}/settings`, { headers })
            ]).then(results => results.map(result => result.status === 'fulfilled' ? result.value : { ok: false }));

            // Orders (handle 401 early)
            if ([ordersRes, bookingsRes, quotesRes, invRes, settingsRes].some(r => r.status === 401 || r.status === 403)) {
                setIsAuthenticated(false);
                localStorage.clear();
                setView('admin-login');
                setIsLoading(false);
                return;
            }
            if (ordersRes.ok) {
                const ordersData = await ordersRes.json();
                const loadedOrders = extractArrayPayload(ordersData);
                if (loadedOrders.some(order => isLongOrderReference(order.id))) {
                    // Repair the accidental UUID references once, preserving their aliases.
                    await checkedFetch(`${API_BASE}/admin/shorten-order-references`, { method: 'POST', headers });
                    const refreshed = await checkedFetch(`${API_BASE}/orders`, { headers });
                    setOrders(extractArrayPayload(await refreshed.json()));
                } else setOrders(loadedOrders);
            }

            // Quotes
            if (quotesRes.ok) {
                const quotesData = await quotesRes.json();
                setQuotes(extractArrayPayload(quotesData));
            }

            // Inventory
            if (invRes.ok) {
                const invData = await invRes.json();
                setInventory(extractArrayPayload(invData));
            }

            // Settings
            if (settingsRes.ok) {
                const settingsData = await settingsRes.json();
                const normalizedSettings = extractObjectPayload(settingsData);
                if (normalizedSettings) {
                    setBusinessSettings(prev => ({ ...prev, ...normalizedSettings }));
                }
            }

            const failed = [ordersRes, bookingsRes, quotesRes, invRes, settingsRes].some(r => !r.ok);
            setDataError(failed ? 'Some data could not be refreshed. You may be viewing older information. Please retry.' : '');
            if (!failed) setLastSynced(new Date());

            // Portal sign-ups
            try {
                const signupsRes = await fetch(`${API_BASE}/admin/customer-signups`, { headers });
                if (signupsRes.ok) setPortalSignups(await signupsRes.json());
            } catch { /* non-critical */ }
        } catch (err) {
            console.error("Failed to fetch data:", err);
            setDataError("Unable to refresh the workspace. Check your connection and retry.");
        } finally {
            fetching.current = false;
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (isAuthenticated) {
            fetchData();
            const pollInterval = setInterval(fetchData, 10 * 60 * 1000);
            window.addEventListener('focus', fetchData);
            return () => { clearInterval(pollInterval); window.removeEventListener('focus', fetchData); };
        }
    }, [isAuthenticated]);

    // ... (rest of handlers remain mostly same, ensure they use headers if copying) ...
    // Since I'm replacing lines 46-349, I need to be careful to include handleBookJob etc.

    // START RE-DECLARING HANDLERS THAT WERE INSIDE THE REPLACEMENT BLOCK

    // Re-impl handleBookJob (Public)
    const handleBookJob = async (jobData) => {
        const newRequest = {
            id: jobData.id || generateId('REQ'),
            customer: jobData.customer,
            email: jobData.email,
            phone: jobData.phone,
            device: jobData.device,
            issue: jobData.issue,
            priority: jobData.priority || 'Normal',
            photo: jobData.photo || null,
            appointmentDate: jobData.appointmentDate,
            appointmentSlot: jobData.appointmentSlot,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };

        try {
            const res = await checkedFetch(`${API_BASE}/booking-requests`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newRequest)
            });
            const saved = await res.json();
            setBookingRequests(prev => [saved, ...prev]);
            setNotifications([{ customer: jobData.customer, device: jobData.device, id: Date.now(), type: 'booking' }, ...notifications]);
            return saved;
        } catch (err) {
            console.error("Failed to save booking request:", err);
            throw err;
        }
    };

    // Helper for auth headers
    const authHeaders = () => ({
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('rebooted_token')}`
    });

    const handleUpdateSettings = async (updates) => {
        try {
            const res = await checkedFetch(`${API_BASE}/settings`, {
                method: 'PATCH',
                headers: authHeaders(),
                body: JSON.stringify(updates)
            });
            const updated = await res.json();
            setBusinessSettings(updated);
        } catch (err) {
            console.error("Failed to update settings:", err);
            setDataError(err.message);
        }
    };

    const handleUpdateOrder = async (id, updates) => {
        try {
            const res = await checkedFetch(`${API_BASE}/orders/${id}`, {
                method: 'PATCH',
                headers: authHeaders(),
                body: JSON.stringify(updates)
            });
            const updated = await res.json();
            setOrders(prev => prev.map(o => o.id === id ? { ...o, ...updated } : o));
        } catch (err) {
            console.error("Failed to update order:", err);
            setDataError(err.message);
        }
    };

    const handleDeleteOrder = async (id) => {
        try {
            await checkedFetch(`${API_BASE}/orders/${id}`, { method: 'DELETE', headers: authHeaders() });
            setOrders(prev => prev.filter(o => o.id !== id));
        } catch (err) {
            console.error("Failed to delete order:", err);
            setDataError(err.message);
        }
    };

    const handleAddOrder = async (newOrder) => {
        try {
            const res = await checkedFetch(`${API_BASE}/orders`, {
                method: 'POST',
                headers: authHeaders(),
                body: JSON.stringify(newOrder)
            });
            const saved = await res.json();
            setOrders(prev => [saved, ...prev]);
        } catch (err) {
            console.error("Failed to add order:", err);
            setDataError(err.message);
        }
    };

    const handleAddInventory = async (newItem) => {
        try {
            const res = await checkedFetch(`${API_BASE}/inventory`, {
                method: 'POST',
                headers: authHeaders(),
                body: JSON.stringify(newItem)
            });
            const saved = await res.json();
            setInventory(prev => [...prev.filter(item => item.id !== saved.id), saved]);
            return saved;
        } catch (err) {
            console.error("Failed to add inventory:", err);
            setDataError(err.message);
        }
    };

    const handleUpdateInventory = async (id, updates) => {
        try {
            const res = await checkedFetch(`${API_BASE}/inventory/${id}`, {
                method: 'PATCH',
                headers: authHeaders(),
                body: JSON.stringify(updates)
            });
            const updated = await res.json();
            setInventory(prev => prev.map(item => item.id === id ? { ...item, ...updated } : item));
        } catch (err) {
            console.error("Failed to update inventory:", err);
            setDataError(err.message);
        }
    };

    const handleDeleteInventory = async (id) => {
        try {
            await checkedFetch(`${API_BASE}/inventory/${id}`, { method: 'DELETE', headers: authHeaders() });
            setInventory(prev => prev.filter(item => item.id !== id));
        } catch (err) {
            console.error("Failed to delete inventory:", err);
            setDataError(err.message);
        }
    };

    const handleUpdateUser = async (username, updates) => {
        try {
            const res = await checkedFetch(`${API_BASE}/users/${username}`, {
                method: 'PATCH',
                headers: authHeaders(),
                body: JSON.stringify(updates)
            });
            const updated = await res.json();
            setCurrentUser(updated);
            localStorage.setItem('rebooted_user', JSON.stringify(updated));
        } catch (err) {
            console.error("Failed to update user:", err);
            setDataError(err.message);
        }
    };

    const handleSendChatMessage = (text, isBot = false, orderId = null) => {
        const newMessage = {
            id: Date.now(),
            text,
            isBot,
            orderId,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        setChatMessages(prev => [...prev, newMessage]);

        if (!isBot) {
            setTimeout(() => {
                const reply = {
                    id: Date.now() + 1,
                    text: "Thanks! Our tech team has been notified. We'll reply here shortly.",
                    isBot: true,
                    orderId,
                    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                };
                setChatMessages(prev => [...prev, reply]);
            }, 1500);
        }
    };

    const updateDecidedBooking = (requestId, status, bookingNotification, alternative) => {
        bookingRevision.current += 1;
        const needsFollowUp = ['failed', 'unconfirmed'].includes(bookingNotification?.state);
        const original = bookingRequests.find(request => request.id === requestId);
        setBookingRequests(previous => {
            if (!needsFollowUp) return previous.filter(request => request.id !== requestId);
            const changes = { status, bookingNotification, alternative };
            if (original && !previous.some(request => request.id === requestId)) {
                // A refresh may have landed while the provider was sending.
                return [{ ...original, ...changes }, ...previous];
            }
            return previous.map(request => request.id === requestId ? { ...request, ...changes } : request);
        });
    };

    const handleApproveRequest = async (requestId) => {
        try {
            const response = await checkedFetch(`${API_BASE}/booking-requests/${requestId}/approve`, { method: 'POST', headers: authHeaders() });
            const saved = await response.json();
            setOrders(prev => [saved, ...prev.filter(o => o.id !== saved.id)]);
            updateDecidedBooking(requestId, 'Approved', saved.bookingNotification);
            return saved.bookingNotification;
        } catch (err) { setDataError(err.message); throw err; }
    };

    const handleContactedElsewhere = async (requestId) => {
        const response = await checkedFetch(`${API_BASE}/booking-requests/${requestId}/contacted-elsewhere`, { method: 'POST', headers: authHeaders() });
        await response.json();
        bookingRevision.current += 1;
        setBookingRequests(prev => prev.filter(r => r.id !== requestId));
    };

    const handleRejectRequest = async (requestId, alternative) => {
        try {
            const response = await checkedFetch(`${API_BASE}/booking-requests/${requestId}/decline`, { method: 'POST', headers: authHeaders(), body: JSON.stringify({ alternative }) });
            const saved = await response.json();
            updateDecidedBooking(requestId, 'Declined', saved.bookingNotification, saved.alternative || alternative);
            return saved.bookingNotification;
        } catch (err) {
            console.error("Failed to reject request:", err);
            setDataError(err.message);
            throw err;
        }
    };

    const handleSubmitQuote = async (quoteData) => {
        const newQuote = {
            id: generateId('QT'),
            name: quoteData.name,
            email: quoteData.email,
            phone: quoteData.phone || '',
            deviceType: quoteData.deviceType,
            message: quoteData.message
        };
        try {
            const res = await checkedFetch(`${API_BASE}/quotes`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newQuote)
            });
            const saved = await res.json();
            setQuotes(prev => [saved, ...prev]);
            return saved;
        } catch (err) {
            console.error("Failed to submit quote:", err);
            throw err;
        }
    };

    const handleDeleteQuote = async (quoteId) => {
        try {
            await checkedFetch(`${API_BASE}/quotes/${quoteId}`, { method: 'DELETE', headers: authHeaders() });
            setQuotes(prev => prev.filter(q => q.id !== quoteId));
        } catch (err) {
            console.error("Failed to delete quote:", err);
            setDataError(err.message);
        }
    };

    const isCustomerView = ['landing', 'tracking', 'booking'].includes(view);

    if (!isAuthChecked) {
        return <div className="app-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}><div>Loading...</div></div>;
    }

    return (
        <div className={`app-container ${isCustomerView ? 'live-gradient-bg' : ''}`}>
            {view === 'landing' && <LandingPage onTrack={handleTrackOrder} onAdmin={() => setView('admin-login')} onBook={() => setView('booking')} onPortal={() => setView('customer-portal')} onLocations={() => setView('locations')} />}
            {view === 'customer-portal' && <CustomerPortal onBack={() => setView('landing')} />}
            {view === 'locations' && <LocationsServicesPage onBack={() => setView('landing')} onBook={() => setView('booking')} />}
            {view === 'admin-login' && (
                <AdminLogin
                    onLogin={(loginResponse) => {
                        const userData = loginResponse.user;
                        setIsAuthenticated(true);
                        setCurrentUser(userData);
                        setMustChangePassword(userData.mustChangePassword);
                        setView('admin');
                        localStorage.setItem('rebooted_auth', 'true');
                        localStorage.setItem('rebooted_user', JSON.stringify(userData));
                        localStorage.setItem('rebooted_token', loginResponse.token); // SAVE TOKEN
                        localStorage.setItem('rebooted_view', 'admin');
                    }}
                    onBack={() => setView('landing')}
                />
            )}
            {view === 'tracking' && <TrackingView order={currentOrder} onBack={() => setView('landing')} onBook={() => setView('booking')} />}
            {view === 'admin' && isAuthenticated && (
                <AdminDashboard
                    user={currentUser}
                    onUpdateUser={handleUpdateUser}
                    orders={orders}
                    setOrders={setOrders}
                    bookingRequests={bookingRequests}
                    bookingListState={bookingListState}
                    onApproveRequest={handleApproveRequest}
                    onContactedElsewhere={handleContactedElsewhere}
                    onRejectRequest={handleRejectRequest}
                    onBack={() => {
                        setIsAuthenticated(false);
                        setCurrentUser(null);
                        setView('landing');
                        localStorage.clear();
                    }}
                    notifications={notifications}
                    setNotifications={setNotifications}
                    darkMode={darkMode}
                    setDarkMode={setDarkMode}
                    mustChangePassword={mustChangePassword}
                    setMustChangePassword={setMustChangePassword}
                    onUpdateOrder={handleUpdateOrder}
                    inventory={inventory}
                    onAddInventory={handleAddInventory}
                    onUpdateInventory={handleUpdateInventory}
                    onDeleteInventory={handleDeleteInventory}
                    chatMessages={chatMessages}
                    onSendMessage={handleSendChatMessage}
                    businessSettings={businessSettings}
                    setBusinessSettings={setBusinessSettings}
                    onUpdateSettings={handleUpdateSettings}
                    onRefresh={fetchData}
                    isLoading={isLoading}
                    dataError={dataError}
                    lastSynced={lastSynced}
                    quotes={quotes}
                    onDeleteQuote={handleDeleteQuote}
                    portalSignups={portalSignups}
                />
            )}
            {view === 'admin' && !isAuthenticated && (
                <div className="container" style={{ textAlign: 'center', padding: '5rem' }}>
                    <h2>Access Denied</h2>
                    <button onClick={() => setView('admin-login')} className="btn btn-primary">Go to Login</button>
                </div>
            )}
            {view === 'standalone-comms' && isAuthenticated && (
                <StandaloneComms
                    user={currentUser}
                    orders={orders}
                    setOrders={setOrders}
                    businessSettings={businessSettings}
                    onUpdateOrder={handleUpdateOrder}
                    onBack={() => setView('admin')}
                />
            )}
            {view === 'standalone-comms' && !isAuthenticated && (
                <AdminLogin
                    onLogin={(loginResponse) => {
                        const userData = loginResponse.user;
                        setIsAuthenticated(true);
                        setCurrentUser(userData);
                        setView('standalone-comms');
                        localStorage.setItem('rebooted_auth', 'true');
                        localStorage.setItem('rebooted_user', JSON.stringify(userData));
                        localStorage.setItem('rebooted_token', loginResponse.token);
                        localStorage.setItem('rebooted_view', 'standalone-comms');
                    }}
                    onBack={() => setView('landing')}
                />
            )}
            {view === 'booking' && <BookingView
                onBack={() => { setView('landing'); }}
                onBook={handleBookJob}
                onQuote={handleSubmitQuote}
                businessSettings={businessSettings}
            />}

            {isCustomerView && (
                <ChatWidget
                    messages={chatMessages}
                    onSendMessage={handleSendChatMessage}
                    currentOrderId={currentOrder?.id}
                />
            )}

            {view !== 'admin' && view !== 'customer-portal' && (
                <footer style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                    &copy; 2026 Rebooted Tech. All rights reserved. Professional Repair Services.
                </footer>
            )}
        </div>
    );
}

export default App;
