import { checkedFetch } from '../lib/api';
import { Wrench, Inbox, Plus, MessageSquare, CalendarDays, Package, Users, BarChart3, Settings, CheckCircle2, ArrowUpRight, RefreshCw } from 'lucide-react';
import './AdminDashboard.css';
import React, { useState, useEffect } from 'react';
import DatePicker from 'react-datepicker';
import "react-datepicker/dist/react-datepicker.css";
import logo from './logo.png';

const AdminDashboard = ({
    user,
    onUpdateUser,
    orders,
    setOrders,
    bookingRequests,
    onApproveRequest,
    onRejectRequest,
    onBack,
    notifications,
    setNotifications,
    darkMode,
    setDarkMode,
    mustChangePassword,
    setMustChangePassword,
    onUpdateOrder,
    inventory,
    onAddInventory,
    onUpdateInventory,
    onDeleteInventory,
    chatMessages,
    onSendMessage,
    businessSettings,
    setBusinessSettings,
    onUpdateSettings,
    isLoading,
    dataError,
    lastSynced,
    onRefresh,
    quotes,
    onDeleteQuote,
    portalSignups = []
}) => {
    const [isCreatingJob, setIsCreatingJob] = useState(false);
    const manualJobId = React.useRef(`RT${crypto.randomUUID()}`);
    const [actionError, setActionError] = useState('');
    const [busyRequest, setBusyRequest] = useState(null);
    const [requestSearch, setRequestSearch] = useState('');
    const [calendarVersion, setCalendarVersion] = useState(0);
    const navItems = [
        ['orders', 'Repairs', Wrench, 'Track progress and keep every repair moving.'],
        ['requests', 'Incoming bookings', Inbox, 'Review customer submissions and turn them into repair jobs.'],
        ['new-job', 'New repair', Plus, 'Create a job for a walk-in or telephone booking.'],
        ['calendar', 'Schedule', CalendarDays, 'Manage drop-offs, collections and your availability.'],
        ['chat', 'Messages', MessageSquare, 'Customer conversations linked to their repairs.'],
        ['whatsapp', 'WhatsApp', MessageSquare, 'Send and manage WhatsApp messages.'],
        ['quotes', 'Quote enquiries', Inbox, 'Review new enquiries and follow up with customers.'],
        ['completed', 'Completed repairs', CheckCircle2, 'Your repair history and collected devices.'],
        ['customers', 'Customers', Users, 'Customer details and repair history in one place.'],
        ['inventory', 'Inventory', Package, 'Manage parts, stock levels and pricing.'],
        ['analytics', 'Reports', BarChart3, 'Understand repair activity and business performance.'],
        ['settings', 'Settings', Settings, 'Manage your business and workspace preferences.']
    ];
    const requestAction = async (id, approve) => {
        if (busyRequest) return;
        if (!approve && !window.confirm('Reject this booking request? This removes it from the incoming queue.')) return;
        setBusyRequest(id);
        try { await (approve ? onApproveRequest(id) : onRejectRequest(id)); }
        finally { setBusyRequest(null); }
    };
    const ordersRef = React.useRef(orders);
    React.useEffect(() => { ordersRef.current = orders; }, [orders]);

    const [activeTab, setActiveTab] = useState(() => sessionStorage.getItem('admin-tab') || 'orders'); // orders, chat, new-job, requests, completed, inventory, analytics, settings
    const currentPage = navItems.find(item => item[0] === activeTab) || navItems[0];
    useEffect(() => { sessionStorage.setItem('admin-tab', activeTab); }, [activeTab]);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterCategory, setFilterCategory] = useState('All');
    const [newOrder, setNewOrder] = useState({ customer: '', email: '', phone: '', device: '', category: 'Phone', issue: '', priority: 'Normal', photo: null, isOther: false, price: '', cost: '' });
    const [showPasswordChange, setShowPasswordChange] = useState(mustChangePassword);
    const [passwords, setPasswords] = useState({ new: '', confirm: '' });
    const [passError, setPassError] = useState('');
    const [selectedOrderId, setSelectedOrderId] = useState(null);
    const [showInvoice, setShowInvoice] = useState(false);
    const [replyText, setReplyText] = useState('');
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [chatView, setChatView] = useState('messages'); // messages, presets, gallery
    const [showAddInventory, setShowAddInventory] = useState(false);
    const [newItem, setNewItem] = useState({ item: '', category: 'Screens', stock: 0, cost: 0, price: 0 });
    const [editingItemId, setEditingItemId] = useState(null);
    const [tempPhone, setTempPhone] = useState('');
    const [tempSmsBody, setTempSmsBody] = useState('');
    const [newPreset, setNewPreset] = useState({ label: '', text: '' });
    const [newWhatsAppPreset, setNewWhatsAppPreset] = useState({ label: '', text: '' });
    const [isEditingPresets, setIsEditingPresets] = useState(false);
    const [editName, setEditName] = useState(user?.displayName || '');
    const [editingOrderFinancialsId, setEditingOrderFinancialsId] = useState(null);
    const [tempFinancials, setTempFinancials] = useState({ price: '', cost: '' });
    const [noteText, setNoteText] = useState('');
    const [customerSearch, setCustomerSearch] = useState('');
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [showPortalSignups, setShowPortalSignups] = useState(false);
    const [selectedBrand, setSelectedBrand] = useState('');
    const [appointments, setAppointments] = useState([]);
    const [calendarDate, setCalendarDate] = useState(new Date());
    const [globalSearch, setGlobalSearch] = useState('');
    const [globalSearchResults, setGlobalSearchResults] = useState(null);
    const [isSearching, setIsSearching] = useState(false);
    const [whatsAppPhone, setWhatsAppPhone] = useState('');
    const [whatsAppText, setWhatsAppText] = useState('');
    const [whatsAppHistory, setWhatsAppHistory] = useState([]);
    const [isWhatsAppSending, setIsWhatsAppSending] = useState(false);
    const [whatsAppError, setWhatsAppError] = useState(null);
    const [isTestingWasender, setIsTestingWasender] = useState(false);
    const [wasenderTestStatus, setWasenderTestStatus] = useState(null);
    const [chatUseWhatsApp, setChatUseWhatsApp] = useState(true);
    const [chatFilter, setChatFilter] = useState('All');

    useEffect(() => {
        if (activeTab === 'calendar') {
            const fetchAppointments = async () => {
                try {
                    const res = await checkedFetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/appointments?date=${calendarDate.toISOString()}`, { headers: { Authorization: `Bearer ${localStorage.getItem('rebooted_token')}` } });
                    const data = await res.json();
                    setAppointments(data);
                } catch (err) {
                    setActionError(err.message);
                }
            };
            fetchAppointments();
        }
    }, [activeTab, calendarDate, calendarVersion, bookingRequests]);

    const handleDeleteAppointment = async (id) => {
        if (!window.confirm("Cancel this appointment?")) return;
        try {
            await checkedFetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/appointments/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${localStorage.getItem('rebooted_token')}` }
            });
            setAppointments(appointments.filter(a => a._id !== id));
        } catch (err) {
            console.error(err);
        }
    };

    React.useEffect(() => {
        if (user?.displayName) setEditName(user.displayName);
    }, [user?.displayName]);

    const getTimeGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return "Good Morning";
        if (hour < 17) return "Good Afternoon";
        return "Good Evening";
    };

    // --- Loading Overlay or Header ---
    const LoadingIndicator = () => (
        isLoading ? <span className="animate-spin" style={{ marginLeft: '1rem', fontSize: '1.2rem' }}>⏳</span> : null
    );

    React.useEffect(() => {
        if (!selectedOrderId) return;
        const order = ordersRef.current.find(o => o.id === selectedOrderId);
        if (!order) return;

        setTempPhone(order.phone || '');

        const hasUnread = (order.notifications || []).some(n => n.type === 'CUSTOMER_REPLY' && n.isRead === false);
        if (!hasUnread) return;

        // Optimistically mark as read in local state immediately so badge clears on click
        setOrders(prev => prev.map(o =>
            o.id === selectedOrderId
                ? { ...o, notifications: (o.notifications || []).map(n => n.type === 'CUSTOMER_REPLY' ? { ...n, isRead: true } : n) }
                : o
        ));

        // Persist to DB in the background
        fetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/orders/${selectedOrderId}/mark-read`, {
            method: 'PATCH',
            headers: { 'Authorization': `Bearer ${localStorage.getItem('rebooted_token')}` }
        }).catch(err => console.error('Failed to persist mark-read:', err));

    }, [selectedOrderId]);

    React.useEffect(() => {
        if (!selectedOrderId || activeTab !== 'chat' || typeof onRefresh !== 'function') return;

        const refreshInterval = setInterval(() => {
            onRefresh();
        }, 15000);

        return () => clearInterval(refreshInterval);
    }, [selectedOrderId, activeTab, onRefresh]);

    const popularDevices = {
        Phone: {
            Apple: ['iPhone 17 Pro Max', 'iPhone 17 Pro', 'iPhone 17 Plus', 'iPhone 17', 'iPhone 16 Pro Max', 'iPhone 16 Pro', 'iPhone 16 Plus', 'iPhone 16', 'iPhone 15 Pro Max', 'iPhone 15 Pro', 'iPhone 15', 'iPhone 14 Pro Max', 'iPhone 14', 'iPhone 13', 'iPhone 12', 'iPhone SE (2022)'],
            Samsung: ['Galaxy S24 Ultra', 'Galaxy S24', 'Galaxy S23 Ultra', 'Galaxy S23', 'Galaxy Z Fold5', 'Galaxy A54'],
            Google: ['Pixel 8 Pro', 'Pixel 8', 'Pixel 7a', 'Pixel 7'],
            Other: ['Nothing Phone (2)', 'OnePlus 11', 'Xiaomi 13']
        },
        Tablet: {
            Apple: ['iPad Pro 12.9 M2', 'iPad Pro 11 M2', 'iPad Air 5', 'iPad 10th Gen', 'iPad mini 6'],
            Samsung: ['Galaxy Tab S9 Ultra', 'Galaxy Tab S9', 'Galaxy Tab S8'],
            Microsoft: ['Surface Pro 9', 'Surface Go 3']
        },
        Computer: {
            Apple: ['MacBook Pro 16 M3', 'MacBook Pro 14 M3', 'MacBook Air 15 M2', 'MacBook Air 13 M2', 'iMac 24 M3'],
            Dell: ['XPS 13', 'XPS 15', 'Inspiron 15'],
            HP: ['Spectre x360', 'Envy 13'],
            Lenovo: ['ThinkPad X1 Carbon', 'Yoga 9i']
        }
    };

    const updateStatus = (id, newStatus) => {
        onUpdateOrder(id, { status: newStatus });
    };

    const handleAddJob = (e) => {
        e.preventDefault();
        if (isCreatingJob || !newOrder.customer || !newOrder.device) return;
        setIsCreatingJob(true);
        setActionError('');

        const jobToSave = {
            id: manualJobId.current,
            customer: newOrder.customer,
            email: newOrder.email,
            phone: newOrder.phone,
            device: newOrder.device,
            category: newOrder.category,
            status: 'In Queue',
            lastUpdate: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            issue: newOrder.issue,
            priority: newOrder.priority,
            photo: newOrder.photo || null,
            price: Number(newOrder.price) || 0,
            cost: Number(newOrder.cost) || 0,
            technician: 'Not Assigned',
            gallery: [],
            notifications: []
        };

        (async () => {
            try {
                const res = await checkedFetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/orders`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${localStorage.getItem('rebooted_token')}`
                    },
                    body: JSON.stringify(jobToSave)
                });
                const saved = await res.json();
                setOrders(prev => [saved, ...prev.filter(o => o.id !== saved.id)]);
                manualJobId.current = `RT${crypto.randomUUID()}`;
                setActiveTab('orders');
                setNewOrder({ customer: '', email: '', phone: '', device: '', category: 'Phone', issue: '', priority: 'Normal', photo: null, isOther: false, price: '', cost: '' });
            } catch (err) {
                setActionError(err.message);
            } finally { setIsCreatingJob(false); }
        })();
    };

    const handleAdminPhotoUpload = (e, orderId) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                onUpdateOrder(orderId, { photo: reader.result });
            };
            reader.readAsDataURL(file);
        }
    };

    const handleGalleryUpload = async (e, orderId) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        const readFile = (file) => new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });

        try {
            const results = await Promise.all(files.map(f => readFile(f)));
            const order = orders.find(o => o.id === orderId) || {};
            const gallery = order.gallery || [];

            // Optimistically update local UI so admin sees images immediately
            if (typeof setOrders === 'function') {
                setOrders(prev => prev.map(o => o.id === orderId ? { ...o, gallery: [...(o.gallery || []), ...results] } : o));
            }

            // Persist to server
            onUpdateOrder(orderId, { gallery: [...gallery, ...results] });

            // Clear the input so selecting the same file again will trigger change
            try { e.target.value = ''; } catch (err) { /* ignore */ }
        } catch (err) {
            console.error('Failed to read gallery files:', err);
            alert('Failed to read selected files. See console for details.');
        }
    };

    const handleSendWhatsApp = async (e) => {
        e.preventDefault();
        const phone = whatsAppPhone.trim();
        const text = whatsAppText.trim();
        if (!phone || !text) {
            setWhatsAppError('Phone number and message text are required.');
            return;
        }

        setWhatsAppError(null);
        setIsWhatsAppSending(true);
        const entryId = Date.now();
        const newEntry = {
            id: entryId,
            phone,
            text,
            status: 'Sending',
            createdAt: new Date().toLocaleString(),
            updatedAt: new Date().toLocaleTimeString()
        };
        setWhatsAppHistory(prev => [newEntry, ...prev]);

        try {
            const res = await checkedFetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/wasender/send`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('rebooted_token')}`
                },
                body: JSON.stringify({ phone, text })
            });
            const result = await res.json();
            if (!res.ok) {
                throw new Error(result?.message || 'Failed to send message');
            }

            setWhatsAppHistory(prev => prev.map(item => item.id === entryId ? {
                ...item,
                status: 'Sent',
                result,
                updatedAt: new Date().toLocaleTimeString()
            } : item));
            setWhatsAppText('');
        } catch (err) {
            const message = err?.message || 'Unknown error';
            setWhatsAppHistory(prev => prev.map(item => item.id === entryId ? {
                ...item,
                status: 'Failed',
                error: message,
                updatedAt: new Date().toLocaleTimeString()
            } : item));
            setWhatsAppError(message);
        } finally {
            setIsWhatsAppSending(false);
        }
    };

    const handleTestWasenderConnection = async () => {
        setWasenderTestStatus(null);
        if (!businessSettings.wasenderConfigured) {
            setWasenderTestStatus({ success: false, message: 'Wasender is not configured. Set WASENDER_API_KEY and reload.' });
            return;
        }

        setIsTestingWasender(true);
        try {
            const res = await checkedFetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/wasender/test`, {
                headers: {
                    Authorization: `Bearer ${localStorage.getItem('rebooted_token')}`
                }
            });
            const result = await res.json();
            if (!res.ok) {
                throw new Error(result?.message || 'Connection test failed');
            }

            const message = result?.data?.status || result?.data?.message || 'Wasender connection is valid.';
            setWasenderTestStatus({ success: true, message });
        } catch (err) {
            const message = err?.message || 'Unknown error while testing Wasender connection.';
            setWasenderTestStatus({ success: false, message });
        } finally {
            setIsTestingWasender(false);
        }
    };

    // Stats Logic
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const stats = {
        totalRevenue: orders.filter(o => o.status === 'Collected').reduce((sum, o) => sum + (o.price || 0), 0),
        activeJobs: orders.filter(o => o.status !== 'Collected').length,
        fixedToday: orders.filter(o => {
            if (o.status !== 'Fixed' && o.status !== 'Collected') return false;
            const fixedDate = o.fixedAt ? new Date(o.fixedAt) : (o.updatedAt ? new Date(o.updatedAt) : null);
            return fixedDate && fixedDate >= todayStart;
        }).length,
        popularDevice: orders.length > 0 ? orders.reduce((acc, curr) => {
            acc[curr.device] = (acc[curr.device] || 0) + 1;
            return acc;
        }, {}) : {}
    };

    const topDevice = Object.entries(stats.popularDevice).sort((a, b) => b[1] - a[1])[0]?.[0] || 'N/A';

    // Search & Filter Logic
    const filteredOrders = orders.filter(order => {
        const matchesSearch = (order.customer || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            order.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (order.device || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (order.phone || '').toLowerCase().includes(searchTerm.toLowerCase());
        const matchesFilter = filterCategory === 'All' || (filterCategory === 'Ready' ? ['Fixed', 'Awaiting Collection'].includes(order.status) : order.status === filterCategory);
        return matchesSearch && matchesFilter;
    });

    // Search the loaded workspace synchronously; clearing a query cannot be
    // overwritten by a slower network response for an earlier query.
    const handleGlobalSearch = (query) => {
        setGlobalSearch(query);
        const term = query.trim().toLowerCase();
        const matches = item => ['id', 'requestId', 'customer', 'email', 'phone', 'device'].some(key => String(item[key] || '').toLowerCase().includes(term));
        setGlobalSearchResults(term ? { orders: orders.filter(matches), bookingRequests: bookingRequests.filter(matches) } : null);
    };

    const handleAddInventory = (e) => {
        e.preventDefault();
        if (!newItem.item) return;
        const newPart = {
            id: `INV${Math.floor(Math.random() * 900) + 100}`,
            item: newItem.item,
            category: newItem.category,
            stock: Number(newItem.stock),
            cost: Number(newItem.cost),
            price: Number(newItem.price)
        };
        onAddInventory(newPart);
        setShowAddInventory(false);
        setNewItem({ item: '', category: 'Screens', stock: 0, cost: 0, price: 0 });
    };

    const handleDeleteInventory = (itemId) => {
        if (window.confirm('Are you sure you want to delete this inventory item?')) {
            onDeleteInventory(itemId);
        }
    };

    const handleUpdateInventoryLocal = (itemId, field, value) => {
        onUpdateInventory(itemId, { [field]: Number(value) || value });
    };

    const handleSendPush = async (orderId, message) => {
        try {
            const res = await checkedFetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/notify/${orderId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('rebooted_token')}`
                },
                body: JSON.stringify({ message })
            });
            const data = await res.json();
            if (data.success) {
                alert(`pushed to ${data.count} devices!`);
                return true;
            } else {
                alert(`Push failed: ${data.message}`);
                return false;
            }
        } catch (err) {
            console.error("Push failed:", err);
            return false;
        }
    };

    const handleSendTwilioSMS = async (to, body) => {
        const { twilioSid, twilioAuthToken, twilioNumber } = businessSettings;

        if (!twilioSid || !twilioAuthToken || !twilioNumber) {
            return false;
        }

        try {
            const response = await checkedFetch(`https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`, {
                method: 'POST',
                headers: {
                    'Authorization': 'Basic ' + btoa(`${twilioSid}:${twilioAuthToken}`),
                    'Content-Type': 'application/x-www-form-urlencoded'
                },
                body: new URLSearchParams({
                    From: twilioNumber,
                    To: to,
                    Body: body
                })
            });

            if (response.ok) {
                console.log("SMS sent successfully!");
                return true;
            } else {
                const errorData = await response.json();
                console.error("Twilio API error:", errorData);
                return false;
            }
        } catch (error) {
            console.error("Request failed:", error);
            return false;
        }
    };

    const handleSendOrderWhatsApp = async (order, body) => {
        if (!order?.phone || !body?.trim()) return false;

        try {
            const res = await checkedFetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/wasender/send`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('rebooted_token')}`
                },
                body: JSON.stringify({ phone: order.phone, text: body })
            });
            const result = await res.json();
            if (!res.ok) {
                console.error('Wasender send failed:', result);
                return false;
            }

            const history = order.notifications || [];
            onUpdateOrder(order.id, {
                notifications: [...history, {
                    type: 'WHATSAPP',
                    text: body,
                    timestamp: new Date().toLocaleTimeString(),
                    isRead: true
                }]
            });
            return true;
        } catch (err) {
            console.error('Failed to send Wasender message:', err);
            return false;
        }
    };

    return (
        <div className="admin-workspace container animate-fade-in" style={{ paddingBottom: '5rem' }}>
            <aside className="admin-sidebar">
                <a className="admin-brand" href="/admin"><img src={logo} alt="Rebooted Tech" /><span>REBOOTED<span>Repair workspace</span></span></a>
                <div className="admin-nav-label">WORKSPACE</div>
                <nav aria-label="Admin navigation">{navItems.map(([id, label, Icon]) => <button key={id} className={activeTab === id ? 'active' : ''} aria-current={activeTab === id ? 'page' : undefined} onClick={() => { setActiveTab(id); setSearchTerm(''); setFilterCategory('All'); setActionError(''); }}><Icon size={18} /><span>{label}</span>{id === 'requests' && bookingRequests.length > 0 && <b>{bookingRequests.length}</b>}{id === 'quotes' && quotes?.length > 0 && <b>{quotes.length}</b>}</button>)}</nav>
                <div className="admin-sidebar-footer"><span className="admin-avatar">{(user?.displayName || 'A').slice(0, 1)}</span><div>{user?.displayName || 'Administrator'}<small>Staff workspace</small></div></div>
            </aside>
            <header className="admin-topbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
                    <img src={logo} alt="Logo" style={{ height: '50px' }} />
                    <div>
                        <h1 style={{ fontSize: '1.5rem', margin: 0 }}>
                            {getTimeGreeting()}, {user?.displayName || 'Admin'}
                            <LoadingIndicator />
                        </h1>
                        <p className="admin-sync" role="status">{isLoading ? 'Refreshing workspace…' : lastSynced ? `Updated ${lastSynced.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · Refreshes every 30 seconds` : 'Connecting to workspace…'}</p>
                    </div>
                </div>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <button
                        onClick={() => onRefresh()}
                        className="btn"
                        style={{ background: 'var(--card-bg)', border: '1px solid var(--border)', display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '0.9rem', padding: '0.6rem 1rem' }}
                        disabled={isLoading}
                    >
                        <span>🔄</span> {isLoading ? 'Syncing...' : 'Refresh'}
                    </button>
                    <button
                        aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
                        onClick={() => setDarkMode(!darkMode)}
                        className="btn glass"
                        style={{ padding: '0.75rem', borderRadius: '50%', width: '45px', height: '45px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >
                        {darkMode ? '☀️' : '🌙'}
                    </button>
                    <button onClick={onBack} className="btn glass">Logout</button>
                </div>
            </header>

            {(dataError || actionError) && <div className="admin-error" role="alert"><span>{actionError || dataError}</span><button className="btn" onClick={() => { setActionError(''); onRefresh(); }}>Retry refresh</button></div>}
            <section className="admin-page-heading"><div><p className="admin-eyebrow">REPAIR OPERATIONS</p><h1>{currentPage[1]}</h1><p>{currentPage[3]}</p></div><button className="btn btn-primary" onClick={() => setActiveTab('new-job')}><Plus size={17} /> New repair</button></section>
            <div className="admin-metrics">
                {[
                    ['Incoming bookings', bookingRequests.length, 'Awaiting your review', 'requests', Inbox],
                    ['Active repairs', stats.activeJobs, 'In your workshop', 'orders', Wrench],
                    ['Ready for collection', orders.filter(o => ['Fixed', 'Awaiting Collection'].includes(o.status)).length, 'Ready to return to customers', 'orders', CheckCircle2],
                    ['Quote enquiries', quotes?.length || 0, 'Follow up with customers', 'quotes', MessageSquare]
                ].map(([label, value, detail, tab, Icon]) => <button className="admin-metric" key={label} onClick={() => { setActiveTab(tab); setSearchTerm(''); setFilterCategory(label === 'Ready for collection' ? 'Ready' : 'All'); }}><div><span>{label}</span><Icon size={18} /></div><strong>{value}</strong><small>{detail}<ArrowUpRight size={14} /></small></button>)}
            </div>
            {bookingRequests.length > 0 && activeTab !== 'requests' && <button className="admin-incoming" onClick={() => setActiveTab('requests')}><Inbox size={20} /><span><strong>{bookingRequests.length} incoming booking{bookingRequests.length === 1 ? '' : 's'} to review</strong><small>Customer submissions are saved here before you approve them as repair jobs.</small></span><ArrowUpRight size={20} /></button>}

            {/* Notifications Area */}
            {notifications.length > 0 && (
                <div style={{
                    position: 'fixed',
                    top: '2rem',
                    right: '2rem',
                    zIndex: 1000,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1rem',
                    maxWidth: '400px',
                    width: '100%'
                }}>
                    {notifications.map((notif, idx) => (
                        <div key={notif.id} className="glass animate-fade-in" style={{
                            padding: '1.5rem',
                            borderLeft: '5px solid var(--accent)',
                            background: 'white',
                            boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center'
                        }}>
                            <div>
                                <div style={{ fontWeight: '700', color: 'var(--accent)', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.25rem' }}>
                                    New Repair Request
                                </div>
                                <div style={{ fontWeight: '600' }}>{notif.customer}</div>
                                <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>{notif.device}</div>
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                <button
                                    onClick={() => {
                                        setNotifications(notifications.filter(n => n.id !== notif.id));
                                        setActiveTab('requests');
                                    }}
                                    className="btn btn-primary"
                                    style={{ padding: '0.5rem 1rem', fontSize: '0.8rem' }}
                                >
                                    View
                                </button>
                                <button
                                    onClick={() => setNotifications(notifications.filter(n => n.id !== notif.id))}
                                    className="btn"
                                    style={{ padding: '0.5rem', background: '#f1f5f9', border: '1px solid var(--border)' }}
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <line x1="18" y1="6" x2="6" y2="18"></line>
                                        <line x1="6" y1="6" x2="18" y2="18"></line>
                                    </svg>
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Global Search All Jobs */}
            <div className="glass animate-fade-in" style={{ padding: '1rem 1.5rem', marginBottom: '1.5rem', position: 'relative', zIndex: 50 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <span style={{ fontSize: '1.2rem' }}>🔍</span>
                    <input
                        type="text"
                        placeholder="Search all jobs by customer name, mobile number, email, device, or ID..."
                        className="input-tracking"
                        style={{ maxWidth: '100%', flex: 1, border: 'none', background: 'transparent', fontSize: '0.95rem' }}
                        value={globalSearch}
                        onChange={(e) => handleGlobalSearch(e.target.value)}
                        id="global-search-input"
                    />
                    {globalSearch && (
                        <button
                            onClick={() => { setGlobalSearch(''); setGlobalSearchResults(null); }}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.1rem', opacity: 0.5, padding: '0.25rem' }}
                        >
                            ✕
                        </button>
                    )}
                    {isSearching && <span className="animate-spin" style={{ fontSize: '1rem' }}>⏳</span>}
                </div>

                {/* Global Search Results Dropdown */}
                {globalSearchResults && (globalSearchResults.orders.length > 0 || globalSearchResults.bookingRequests.length > 0) && (
                    <div style={{
                        position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100,
                        background: 'var(--card-bg)', border: '1px solid var(--border)', borderTop: 'none',
                        borderRadius: '0 0 12px 12px', boxShadow: '0 10px 30px rgba(0,0,0,0.15)',
                        maxHeight: '500px', overflowY: 'auto'
                    }}>
                        {globalSearchResults.orders.length > 0 && (
                            <div>
                                <div style={{ padding: '0.75rem 1.5rem', background: 'var(--bg-subtle)', fontWeight: '700', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <span>📋</span> Orders ({globalSearchResults.orders.length})
                                </div>
                                {globalSearchResults.orders.map(order => (
                                    <div
                                        key={order.id}
                                        style={{
                                            padding: '1rem 1.5rem', borderBottom: '1px solid var(--border)', cursor: 'pointer',
                                            display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem',
                                            transition: 'background 0.15s'
                                        }}
                                        onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-subtle)'}
                                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                        onClick={() => {
                                            setGlobalSearch(''); setGlobalSearchResults(null);
                                            if (order.status === 'Collected') {
                                                setActiveTab('completed');
                                                setSearchTerm(order.id);
                                            } else {
                                                setActiveTab('orders');
                                                setSearchTerm(order.id);
                                                setFilterCategory('All');
                                            }
                                        }}
                                    >
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.25rem' }}>
                                                <span style={{ fontWeight: '700', color: 'var(--primary)', fontSize: '0.9rem' }}>{order.id}</span>
                                                <span style={{ fontWeight: '600' }}>{order.customer}</span>
                                            </div>
                                            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                                                <span>{order.device}</span>
                                                {order.phone && <span>📞 {order.phone}</span>}
                                                {order.email && <span>✉️ {order.email}</span>}
                                            </div>
                                        </div>
                                        <span style={{
                                            padding: '4px 12px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: '600', whiteSpace: 'nowrap',
                                            background: order.status === 'Collected' ? '#f1f5f9' : order.status === 'Fixed' ? 'rgba(6,193,103,0.1)' : order.status === 'In Queue' ? 'rgba(99,102,241,0.1)' : 'rgba(245,158,11,0.1)',
                                            color: order.status === 'Collected' ? '#475569' : order.status === 'Fixed' ? '#06C167' : order.status === 'In Queue' ? '#6366f1' : '#f59e0b'
                                        }}>
                                            {order.status}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                        {globalSearchResults.bookingRequests.length > 0 && (
                            <div>
                                <div style={{ padding: '0.75rem 1.5rem', background: 'var(--bg-subtle)', fontWeight: '700', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <span>📩</span> Pending Booking Requests ({globalSearchResults.bookingRequests.length})
                                </div>
                                {globalSearchResults.bookingRequests.map(req => (
                                    <div
                                        key={req.id}
                                        style={{
                                            padding: '1rem 1.5rem', borderBottom: '1px solid var(--border)', cursor: 'pointer',
                                            display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem',
                                            transition: 'background 0.15s'
                                        }}
                                        onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-subtle)'}
                                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                        onClick={() => {
                                            setGlobalSearch(''); setGlobalSearchResults(null);
                                            setActiveTab('requests');
                                        }}
                                    >
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.25rem' }}>
                                                <span style={{ fontWeight: '700', color: '#f59e0b', fontSize: '0.9rem' }}>{req.id}</span>
                                                <span style={{ fontWeight: '600' }}>{req.customer}</span>
                                            </div>
                                            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                                                <span>{req.device}</span>
                                                {req.phone && <span>📞 {req.phone}</span>}
                                                {req.email && <span>✉️ {req.email}</span>}
                                            </div>
                                        </div>
                                        <span style={{
                                            padding: '4px 12px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: '600',
                                            background: 'rgba(245,158,11,0.1)', color: '#f59e0b'
                                        }}>
                                            Pending
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
                {globalSearchResults && globalSearchResults.orders.length === 0 && globalSearchResults.bookingRequests.length === 0 && (
                    <div style={{
                        position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100,
                        background: 'var(--card-bg)', border: '1px solid var(--border)', borderTop: 'none',
                        borderRadius: '0 0 12px 12px', boxShadow: '0 10px 30px rgba(0,0,0,0.15)',
                        padding: '2rem', textAlign: 'center', color: 'var(--text-muted)'
                    }}>
                        <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>🔍</div>
                        <div style={{ fontWeight: '600' }}>No results found</div>
                        <div style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>Try searching by name, phone number, email, or order ID</div>
                    </div>
                )}
            </div>

            {/* Search & Filter Bar */}
            {activeTab === 'orders' && (
                <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: '300px', position: 'relative' }}>
                        <input
                            type="text"
                            placeholder="Search by Order ID, Customer, or Device..."
                            className="input-tracking"
                            style={{ maxWidth: '100%', paddingLeft: '3rem' }}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                        <span style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', opacity: 0.5 }}>🔍</span>
                    </div>
                    <select
                        className="glass"
                        style={{ padding: '0 1.5rem', border: '2px solid var(--border)', outline: 'none', cursor: 'pointer' }}
                        value={filterCategory}
                        onChange={(e) => setFilterCategory(e.target.value)}
                    >
                        <option value="All">All Statuses</option><option value="Ready">Ready for collection</option>
                        <option value="In Queue">In Queue</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Awaiting Parts">Awaiting Parts</option>
                        <option value="Board Repair">Board Repair</option>
                        <option value="Awaiting Approval">Awaiting Approval</option>
                        <option value="Fixed">Fixed</option>
                        <option value="Awaiting Collection">Awaiting Collection</option>
                    </select>
                </div>
            )}

            {activeTab === 'new-job' && (
                <div className="glass animate-fade-in" style={{ padding: '0', overflow: 'hidden' }}>
                    <div style={{ padding: '2rem 2rem 1rem', borderBottom: '1px solid var(--border)' }}>
                        <h2 style={{ fontSize: '1.5rem', fontWeight: '800' }}>Create New Repair Job</h2>
                        <p style={{ opacity: 0.6, fontSize: '0.9rem' }}>Enter customer and device details to generate a new order.</p>
                    </div>

                    <form onSubmit={handleAddJob} style={{ padding: '2rem', background: 'var(--bg-subtle)' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>

                            {/* Section 1: Customer Details */}
                            <div className="glass" style={{ padding: '1.5rem', background: 'white' }}>
                                <h3 style={{ fontSize: '1rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary)' }}>
                                    <span>👤</span> Customer Details
                                </h3>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.4rem' }}>Full Name</label>
                                        <input
                                            type="text"
                                            className="input-tracking"
                                            placeholder="e.g. John Doe"
                                            value={newOrder.customer}
                                            onChange={e => setNewOrder({ ...newOrder, customer: e.target.value })}
                                            required
                                            style={{ background: 'var(--bg-subtle)' }}
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.4rem' }}>Email Address</label>
                                        <input
                                            type="email"
                                            className="input-tracking"
                                            placeholder="john@example.com"
                                            value={newOrder.email}
                                            onChange={e => setNewOrder({ ...newOrder, email: e.target.value })}
                                            style={{ background: 'var(--bg-subtle)' }}
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.4rem' }}>Contact Number</label>
                                        <input
                                            type="tel"
                                            className="input-tracking"
                                            placeholder="07700 900000"
                                            value={newOrder.phone}
                                            onChange={e => setNewOrder({ ...newOrder, phone: e.target.value })}
                                            style={{ background: 'var(--bg-subtle)' }}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Section 2: Device Details */}
                            <div className="glass" style={{ padding: '1.5rem', background: 'white' }}>
                                <h3 style={{ fontSize: '1rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary)' }}>
                                    <span>📱</span> Device Information
                                </h3>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.4rem' }}>Type</label>
                                            <select
                                                className="input-tracking"
                                                value={newOrder.category}
                                                onChange={e => {
                                                    setNewOrder({ ...newOrder, category: e.target.value, device: '' });
                                                    setSelectedBrand('');
                                                }}
                                                style={{ background: 'var(--bg-subtle)' }}
                                            >
                                                <option value="Phone">Phone</option>
                                                <option value="Tablet">Tablet</option>
                                                <option value="Computer">Computer</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.4rem' }}>Priority</label>
                                            <select
                                                className="input-tracking"
                                                value={newOrder.priority}
                                                onChange={e => setNewOrder({ ...newOrder, priority: e.target.value })}
                                                style={{ background: 'var(--bg-subtle)', color: newOrder.priority === 'Express' ? '#ef4444' : 'inherit', fontWeight: newOrder.priority === 'Express' ? '700' : '400' }}
                                            >
                                                <option value="Normal">Normal Service</option>
                                                <option value="Express">⚡ Express (+£20)</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.4rem' }}>Brand</label>
                                            <select
                                                className="input-tracking"
                                                value={selectedBrand}
                                                onChange={e => {
                                                    setSelectedBrand(e.target.value);
                                                    setNewOrder({ ...newOrder, device: '' });
                                                }}
                                                style={{ background: 'var(--bg-subtle)' }}
                                            >
                                                <option value="">Select Brand...</option>
                                                {popularDevices[newOrder.category] && Object.keys(popularDevices[newOrder.category]).map(brand => (
                                                    <option key={brand} value={brand}>{brand}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.4rem' }}>Model</label>
                                            <select
                                                className="input-tracking"
                                                value={newOrder.isOther ? 'Other' : newOrder.device}
                                                onChange={e => {
                                                    if (e.target.value === 'Other') {
                                                        setNewOrder({ ...newOrder, isOther: true, device: '' });
                                                    } else {
                                                        setNewOrder({ ...newOrder, isOther: false, device: e.target.value });
                                                    }
                                                }}
                                                required
                                                disabled={!selectedBrand}
                                                style={{ background: 'var(--bg-subtle)', opacity: !selectedBrand ? 0.6 : 1 }}
                                            >
                                                <option value="">{selectedBrand ? 'Select Model...' : 'Select Brand First'}</option>
                                                {selectedBrand && popularDevices[newOrder.category]?.[selectedBrand]?.map(dev => (
                                                    <option key={dev} value={dev}>{dev}</option>
                                                ))}
                                                <option value="Other">Other (Manual Entry)</option>
                                            </select>
                                        </div>
                                    </div>

                                    {newOrder.isOther && (
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.4rem' }}>Manual Model Entry</label>
                                            <input
                                                type="text"
                                                className="input-tracking"
                                                placeholder="Enter custom model name"
                                                value={newOrder.device}
                                                onChange={e => setNewOrder({ ...newOrder, device: e.target.value })}
                                                style={{ background: 'var(--bg-subtle)' }}
                                                autoFocus
                                            />
                                        </div>
                                    )}

                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.4rem' }}>Issue Description</label>
                                        <textarea
                                            className="input-tracking"
                                            placeholder="What needs fixing?"
                                            value={newOrder.issue}
                                            onChange={e => setNewOrder({ ...newOrder, issue: e.target.value })}
                                            style={{ minHeight: '80px', background: 'var(--bg-subtle)' }}
                                            required
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Section 3: Financials & Media */}
                            <div className="glass" style={{ padding: '1.5rem', background: 'white', display: 'flex', flexDirection: 'column' }}>
                                <h3 style={{ fontSize: '1rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary)' }}>
                                    <span>💷</span> Financials & Photo
                                </h3>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.4rem' }}>Cost To You (£)</label>
                                        <input
                                            type="number"
                                            min="0" step="0.01"
                                            className="input-tracking"
                                            placeholder="0.00"
                                            value={newOrder.cost}
                                            onChange={e => setNewOrder({ ...newOrder, cost: e.target.value })}
                                            style={{ background: 'var(--bg-subtle)' }}
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.4rem' }}>Charge Customer (£)</label>
                                        <input
                                            type="number"
                                            min="0" step="0.01"
                                            className="input-tracking"
                                            placeholder="0.00"
                                            value={newOrder.price}
                                            onChange={e => setNewOrder({ ...newOrder, price: e.target.value })}
                                            style={{ background: 'var(--bg-subtle)', fontWeight: '700', color: 'var(--primary)' }}
                                            required
                                        />
                                    </div>
                                </div>

                                <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.4rem' }}>Device Photo</label>
                                    <label
                                        className="btn glass"
                                        style={{
                                            flex: 1,
                                            border: '2px dashed var(--border)',
                                            background: 'var(--bg-subtle)',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '0.5rem',
                                            cursor: 'pointer',
                                            padding: '1rem',
                                            minHeight: '120px'
                                        }}
                                    >
                                        {newOrder.photo ? (
                                            <>
                                                <img src={newOrder.photo} alt="Preview" style={{ width: '80px', height: '80px', objectFit: 'cover', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }} />
                                                <span style={{ fontSize: '0.8rem', color: 'var(--primary)', fontWeight: '600' }}>Click to Change</span>
                                            </>
                                        ) : (
                                            <>
                                                <span style={{ fontSize: '1.5rem', opacity: 0.5 }}>📸</span>
                                                <span style={{ fontSize: '0.9rem', fontWeight: '600', color: 'var(--text-muted)' }}>Upload Device Photo</span>
                                            </>
                                        )}
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={(e) => {
                                                const file = e.target.files[0];
                                                if (file) {
                                                    const reader = new FileReader();
                                                    reader.onloadend = () => setNewOrder({ ...newOrder, photo: reader.result });
                                                    reader.readAsDataURL(file);
                                                }
                                            }}
                                            style={{ display: 'none' }}
                                        />
                                    </label>
                                </div>
                            </div>
                        </div>

                        <div style={{ marginTop: '2rem', display: 'flex', justifyContent: 'flex-end', paddingTop: '1.5rem', borderTop: '1px solid var(--border)' }}>
                            <button
                                type="submit"
                                disabled={isCreatingJob}
                                className="btn btn-primary"
                                style={{
                                    padding: '1rem 3rem',
                                    fontSize: '1.1rem',
                                    fontWeight: '700',
                                    borderRadius: '12px',
                                    boxShadow: '0 10px 15px -3px rgba(37, 99, 235, 0.3)'
                                }}
                            >
                                + Create Order
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {activeTab === 'orders' && (
                <div className="glass" style={{ padding: '1rem', overflowX: 'auto' }}>
                    <table className="admin-repair-table" style={{ width: '100%', minWidth: '900px', borderCollapse: 'collapse', textAlign: 'left' }}>
                        <thead>
                            <tr style={{ borderBottom: '1px solid var(--border)' }}>
                                <th style={{ padding: '1rem' }}>Order ID</th>
                                <th style={{ padding: '1rem' }}>Photo</th>
                                <th style={{ padding: '1rem' }}>Customer / Tech</th>
                                <th style={{ padding: '1rem' }}>Device</th>
                                <th style={{ padding: '1rem' }}>Financials</th>
                                <th style={{ padding: '1rem' }}>Status</th>
                                <th style={{ padding: '1rem' }}>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {isLoading && orders.length === 0 ? (
                                <tr>
                                    <td colSpan="8" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
                                            <span style={{ fontSize: '2rem' }} className="animate-spin">⏳</span>
                                            <span>Syncing repair jobs...</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : filteredOrders.filter(o => o.status !== 'Collected').length === 0 ? (
                                <tr>
                                    <td colSpan="8" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>No matching active repairs.</td>
                                </tr>
                            ) : (
                                filteredOrders.filter(o => o.status !== 'Collected').sort((a, b) => Number(b.priority === 'Express') - Number(a.priority === 'Express')).map(order => (
                                    <tr key={order.id} style={{ borderBottom: '1px solid var(--border)' }}>
                                        <td data-label="Reference" style={{ padding: '1.5rem 1rem', fontWeight: '600', color: 'var(--primary)' }}>{order.id}</td>
                                        <td data-label="Photo" style={{ padding: '1rem' }}>
                                            <div style={{ textAlign: 'center' }}>
                                                <div style={{ width: '50px', height: '50px', background: 'var(--bg-subtle)', borderRadius: '8px', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', margin: '0 auto 0.5rem' }}>
                                                    {order.photo ? <img src={order.photo} alt="Device" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : '📱'}
                                                </div>
                                                <label style={{ fontSize: '0.6rem', padding: '2px 4px', background: 'var(--border)', border: 'none', borderRadius: '4px', cursor: 'pointer', display: 'inline-block' }}>
                                                    {order.photo ? 'Update' : 'Upload'}
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        onChange={(e) => handleAdminPhotoUpload(e, order.id)}
                                                        style={{ display: 'none' }}
                                                    />
                                                </label>
                                            </div>
                                        </td>
                                        <td data-label="Customer"                                             style={{ padding: '1.5rem 1rem', cursor: 'pointer' }}
                                            onClick={() => { setSelectedOrderId(order.id); setActiveTab('chat'); }}
                                            className="hover-bg-subtle"
                                            title="Click for details"
                                        >
                                            <div style={{ fontWeight: '700', textDecoration: 'underline', textUnderlineOffset: '4px' }}>{order.customer}</div>
                                            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{order.phone || order.email}</div>
                                        </td>

                                        <td data-label="Device" style={{ padding: '1.5rem 1rem' }}>
                                            <div style={{ fontWeight: '600' }}>{order.device}</div>
                                            {order.issue && (
                                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={order.issue}>
                                                    🔧 {order.issue}
                                                </div>
                                            )}
                                        </td>
                                        <td data-label="Pricing" style={{ padding: '1.5rem 1rem' }}>
                                            {editingOrderFinancialsId === order.id ? (
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                        <span style={{ fontSize: '0.7rem', width: '35px', fontWeight: '600' }}>Price:</span>
                                                        <input
                                                            type="number"
                                                            value={tempFinancials.price}
                                                            onChange={(e) => setTempFinancials({ ...tempFinancials, price: e.target.value })}
                                                            style={{ width: '70px', padding: '2px 4px', fontSize: '0.8rem', border: '1px solid var(--primary)', borderRadius: '4px' }}
                                                            autoFocus
                                                        />
                                                    </div>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                        <span style={{ fontSize: '0.7rem', width: '35px', color: 'var(--text-muted)' }}>Cost:</span>
                                                        <input
                                                            type="number"
                                                            value={tempFinancials.cost}
                                                            onChange={(e) => setTempFinancials({ ...tempFinancials, cost: e.target.value })}
                                                            style={{ width: '70px', padding: '2px 4px', fontSize: '0.8rem', border: '1px solid var(--border)', borderRadius: '4px' }}
                                                        />
                                                    </div>
                                                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '4px' }}>
                                                        <button
                                                            className="btn btn-primary"
                                                            style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                                                            onClick={() => {
                                                                onUpdateOrder(order.id, {
                                                                    price: parseFloat(tempFinancials.price) || 0,
                                                                    cost: parseFloat(tempFinancials.cost) || 0
                                                                });
                                                                setEditingOrderFinancialsId(null);
                                                            }}
                                                        >
                                                            Save
                                                        </button>
                                                        <button
                                                            className="btn glass"
                                                            style={{ padding: '2px 8px', fontSize: '0.7rem', border: '1px solid var(--border)' }}
                                                            onClick={() => setEditingOrderFinancialsId(null)}
                                                        >
                                                            Cancel
                                                        </button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div
                                                    onClick={() => {
                                                        setEditingOrderFinancialsId(order.id);
                                                        setTempFinancials({ price: order.price || 0, cost: order.cost || 0 });
                                                    }}
                                                    style={{ cursor: 'pointer', padding: '4px', borderRadius: '4px', transition: 'background 0.2s' }}
                                                    className="gallery-item-hover"
                                                    title="Click to edit financials"
                                                >
                                                    <div style={{ fontWeight: '800', color: 'var(--primary)', fontSize: '1rem' }}>Customer price: £{order.price || 0}</div>
                                                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Parts cost: £{order.cost || 0}</div>
                                                    <div style={{ fontSize: '0.7rem', color: 'var(--success)', fontWeight: '800' }}>Margin: £{(order.price || 0) - (order.cost || 0)}</div>
                                                    <div style={{ fontSize: '0.65rem', opacity: 0, marginTop: '2px', color: 'var(--primary)', fontStyle: 'italic' }}>Click to edit</div>
                                                </div>
                                            )}
                                        </td>
                                        <td data-label="Status" style={{ padding: '1.5rem 1rem' }}>
                                            <span style={{
                                                padding: '6px 14px',
                                                borderRadius: '20px',
                                                fontSize: '0.85rem',
                                                fontWeight: '600',
                                                whiteSpace: 'nowrap',
                                                background:
                                                    ['Fixed', 'Awaiting Collection', 'Collected'].includes(order.status) ? 'rgba(6, 193, 103, 0.1)' :
                                                        order.status === 'In Progress' ? 'rgba(255, 107, 0, 0.1)' :
                                                            order.status === 'Awaiting Parts' ? 'rgba(239, 68, 68, 0.1)' :
                                                                order.status === 'Board Repair' ? 'rgba(249, 115, 22, 0.1)' :
                                                                    order.status === 'Awaiting Approval' ? 'rgba(251, 191, 36, 0.1)' :
                                                                        'var(--bg-subtle)',
                                                color:
                                                    ['Fixed', 'Awaiting Collection', 'Collected'].includes(order.status) ? '#06C167' :
                                                        order.status === 'In Progress' ? 'var(--primary)' :
                                                            order.status === 'Awaiting Parts' ? '#ef4444' :
                                                                order.status === 'Board Repair' ? '#f97316' :
                                                                    order.status === 'Awaiting Approval' ? '#fbbf24' :
                                                                        'var(--text-muted)',
                                                border: '1px solid',
                                                borderColor:
                                                    ['Fixed', 'Awaiting Collection', 'Collected'].includes(order.status) ? '#06C167' :
                                                        order.status === 'In Progress' ? 'var(--primary)' :
                                                            order.status === 'Awaiting Parts' ? '#ef4444' :
                                                                order.status === 'Board Repair' ? '#f97316' :
                                                                    order.status === 'Awaiting Approval' ? '#fbbf24' :
                                                                        'var(--border)',
                                            }}>
                                                {order.status}
                                            </span>
                                        </td>
                                        <td data-label="Actions" style={{ padding: '1.5rem 1rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                            <select
                                                style={{ background: 'var(--card-bg)', color: 'var(--text-main)', border: '1px solid var(--border)', padding: '6px', borderRadius: '4px', outline: 'none' }}
                                                value={order.status}
                                                onChange={(e) => updateStatus(order.id, e.target.value)}
                                            >
                                                <option value="In Queue">In Queue</option>
                                                <option value="In Progress">In Progress</option>
                                                <option value="Awaiting Parts">Awaiting Parts</option>
                                                <option value="Awaiting Approval">Awaiting Approval</option>
                                                <option value="Board Repair">Board Repair</option>
                                                <option value="Fixed">Fixed</option>
                                                <option value="Awaiting Collection">Awaiting Collection</option>
                                                <option value="Collected">Collected</option>
                                            </select>
                                            <div style={{ display: 'flex', gap: '4px' }}>
                                                <button
                                                    className="btn glass"
                                                    style={{ padding: '0.4rem 0.8rem', background: 'var(--primary)', color: 'white', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                                                    onClick={() => { setSelectedOrderId(order.id); setActiveTab('chat'); }}
                                                    title="Open Details & Comms"
                                                >
                                                    <span>Open</span>
                                                </button>
                                                <button
                                                    className="btn glass"
                                                    style={{ padding: '0.4rem', background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}
                                                    onClick={() => { setSelectedOrderId(order.id); setShowInvoice(true); }}
                                                    title="Invoice"
                                                >
                                                    📄
                                                </button>
                                                <button
                                                    className="btn btn-primary"
                                                    style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}
                                                    onClick={() => { if (window.confirm(`Mark ${order.id} as collected by the customer?`)) updateStatus(order.id, 'Collected'); }}
                                                >
                                                    Collected
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {activeTab === 'requests' && (
                <section><label className="admin-request-search">Find an incoming booking<input className="input-tracking" value={requestSearch} onChange={e => setRequestSearch(e.target.value)} placeholder="Name, reference, device, email or phone" /></label><div className="glass" style={{ padding: '1rem', overflowX: 'auto' }}>
                    <table style={{ width: '100%', minWidth: '700px', borderCollapse: 'collapse', textAlign: 'left' }}>
                        <thead>
                            <tr style={{ borderBottom: '1px solid var(--border)' }}>
                                <th style={{ padding: '1rem' }}>Request ID</th>
                                <th style={{ padding: '1rem' }}>Customer</th>
                                <th style={{ padding: '1rem' }}>Device</th>
                                <th style={{ padding: '1rem' }}>Issue</th>
                                <th style={{ padding: '1rem' }}>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {bookingRequests.length === 0 ? (
                                <tr>
                                    <td colSpan="5" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>No pending booking requests.</td>
                                </tr>
                            ) : !bookingRequests.some(request => ['id', 'customer', 'device', 'email', 'phone'].some(key => String(request[key] || '').toLowerCase().includes(requestSearch.toLowerCase()))) ? <tr><td colSpan="5" style={{ padding: '2rem', textAlign: 'center' }}>No bookings match your search. <button className="btn" onClick={() => setRequestSearch('')}>Clear search</button></td></tr> : (
                                bookingRequests.filter(request => ['id', 'customer', 'device', 'email', 'phone'].some(key => String(request[key] || '').toLowerCase().includes(requestSearch.toLowerCase()))).map(request => (
                                    <tr key={request.id} style={{ borderBottom: '1px solid var(--border)' }}>
                                        <td style={{ padding: '1.5rem 1rem', fontWeight: '600', color: 'var(--primary)' }}>{request.id}</td>
                                        <td style={{ padding: '1.5rem 1rem' }}>
                                            <div style={{ fontWeight: '600' }}>{request.customer}</div>
                                            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{request.email}</div>
                                            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{request.phone}</div>
                                        </td>
                                        <td style={{ padding: '1.5rem 1rem' }}>{request.device}<small className="admin-appointment">{request.appointmentDate ? new Date(request.appointmentDate).toLocaleDateString('en-GB') : 'No drop-off scheduled'} {request.appointmentSlot || ''}</small></td>
                                        <td style={{ padding: '1.5rem 1rem', fontSize: '0.9rem', maxWidth: '300px' }}>{request.issue}</td>
                                        <td style={{ padding: '1.5rem 1rem', display: 'flex', gap: '0.5rem' }}>
                                            <button
                                                className="btn btn-primary"
                                                style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}
                                                disabled={!!busyRequest} onClick={() => requestAction(request.id, true)}
                                            >
                                                Approve
                                            </button>
                                            <button
                                                className="btn"
                                                style={{ padding: '0.5rem 1rem', fontSize: '0.85rem', background: '#fee2e2', color: '#991b1b' }}
                                                disabled={!!busyRequest} onClick={() => requestAction(request.id, false)}
                                            >
                                                Reject
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div></section>
            )}

            {activeTab === 'quotes' && (
                <div className="animate-fade-in">
                    <div style={{ marginBottom: '1.5rem' }}>
                        <h2 style={{ fontSize: '1.5rem', fontWeight: '800', marginBottom: '0.5rem' }}>Quote Enquiries</h2>
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>View messages from customers requesting quotes.</p>
                    </div>
                    {(!quotes || quotes.length === 0) ? (
                        <div className="glass" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                            <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>💬</div>
                            <div style={{ fontWeight: '600', fontSize: '1.1rem' }}>No quote enquiries yet</div>
                            <div style={{ fontSize: '0.9rem', marginTop: '0.5rem' }}>When customers send a quote request, they'll appear here.</div>
                        </div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            {quotes.map(q => (
                                <div key={q.id} className="glass" style={{ padding: '1.5rem', position: 'relative' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
                                        <div style={{ flex: 1, minWidth: '200px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
                                                <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'linear-gradient(135deg, #8b5cf6, #6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: '700', fontSize: '1rem' }}>
                                                    {q.name?.charAt(0)?.toUpperCase() || '?'}
                                                </div>
                                                <div>
                                                    <div style={{ fontWeight: '700', fontSize: '1.05rem' }}>{q.name}</div>
                                                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{q.id}</div>
                                                </div>
                                            </div>
                                            <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', marginBottom: '1rem', fontSize: '0.9rem' }}>
                                                <div><span style={{ color: 'var(--text-muted)' }}>Email:</span> <a href={`mailto:${q.email}`} style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: '500' }}>{q.email}</a></div>
                                                {q.phone && <div><span style={{ color: 'var(--text-muted)' }}>Phone:</span> <span style={{ fontWeight: '500' }}>{q.phone}</span></div>}
                                                <div><span style={{ color: 'var(--text-muted)' }}>Device:</span> <span style={{ fontWeight: '600' }}>{q.deviceType}</span></div>
                                            </div>
                                            <div style={{ background: 'var(--bg-subtle)', padding: '1rem', borderRadius: '8px', fontSize: '0.95rem', lineHeight: '1.5', borderLeft: '3px solid #8b5cf6' }}>
                                                {q.message}
                                            </div>
                                            <div style={{ marginTop: '0.75rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                                                Received: {new Date(q.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} at {new Date(q.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
                                            <a
                                                href={`mailto:${q.email}?subject=Re: Quote Enquiry ${q.id} - ${q.deviceType}&body=Hi ${q.name},%0D%0A%0D%0AThank you for your quote enquiry regarding your ${q.deviceType}.%0D%0A%0D%0A`}
                                                className="btn btn-primary"
                                                style={{ padding: '0.5rem 1rem', fontSize: '0.85rem', textDecoration: 'none' }}
                                            >
                                                Reply
                                            </a>
                                            <button
                                                className="btn"
                                                style={{ padding: '0.5rem 1rem', fontSize: '0.85rem', background: '#fee2e2', color: '#991b1b' }}
                                                onClick={() => {
                                                    if (window.confirm('Delete this quote enquiry?')) {
                                                        onDeleteQuote(q.id);
                                                    }
                                                }}
                                            >
                                                Delete
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {activeTab === 'chat' && (
                <div className="animate-fade-in" style={{ height: '70vh', display: 'grid', gridTemplateColumns: 'minmax(250px, 1fr) 2fr', gap: '2rem' }}>

                    {/* Active Threads List */}
                    <div className="glass" style={{ padding: '0', overflowY: 'hidden', display: 'flex', flexDirection: 'column' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.5rem 1.5rem 0.5rem' }}>
                            <h3 style={{ fontSize: '1.1rem', margin: 0 }}>Active Queries</h3>
                            <button 
                                onClick={() => window.open('/support-inbox', '_blank')}
                                className="btn" 
                                style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem', background: 'var(--primary)', color: 'white', border: 'none', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                            >
                                🌟 Open Liquid Inbox
                            </button>
                        </div>
                        <div style={{ padding: '0 1.5rem 0.5rem', margin: 0, fontSize: '0.8rem', opacity: 0.6 }}>Select a thread to view & reply</div>
                        <div style={{ padding: '0 1.5rem 1rem' }}>
                            <select 
                                value={chatFilter}
                                onChange={(e) => setChatFilter(e.target.value)}
                                className="input" 
                                style={{ width: '100%', padding: '0.5rem', fontSize: '0.8rem', background: 'var(--bg-subtle)' }}
                            >
                                <option value="All">All Statuses</option><option value="Ready">Ready for collection</option>
                                <option value="Open">Open</option>
                                <option value="Important">Important</option>
                                <option value="In Progress">In Progress</option>
                                <option value="Waiting Customer">Waiting Customer</option>
                            </select>
                        </div>
                        <div style={{ padding: '0 1rem 1rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            {orders
                                .filter(o => (o.notifications || []).length >= 0 && !o.hideFromChat)
                                .filter(o => chatFilter === 'All' || (o.chatStatus || 'Open') === chatFilter)
                                .sort((a, b) => {
                                    // Pinned items always on top
                                    if (a.isPinned && !b.isPinned) return -1;
                                    if (!a.isPinned && b.isPinned) return 1;

                                    // Sort orders with unread messages first
                                    const aUnread = (a.notifications || []).filter(n => n.type === 'CUSTOMER_REPLY' && n.isRead === false).length;
                                    const bUnread = (b.notifications || []).filter(n => n.type === 'CUSTOMER_REPLY' && n.isRead === false).length;
                                    if (bUnread > 0 && aUnread === 0) return 1;
                                    if (aUnread > 0 && bUnread === 0) return -1;
                                    return 0;
                                })
                                .map(order => {
                                    const hasMsgs = (order.notifications || []).length > 0;
                                    const unreadCount = (order.notifications || []).filter(n => n.type === 'CUSTOMER_REPLY' && n.isRead === false).length;
                                    const hasUnread = unreadCount > 0;
                                    return (
                                        <div
                                            key={order.id}
                                            className="btn glass"
                                            style={{
                                                textAlign: 'left',
                                                padding: '1rem',
                                                border: hasUnread ? '2px solid #ef4444' : (selectedOrderId === order.id ? '2px solid var(--primary)' : '1px solid var(--border)'),
                                                background: hasUnread ? 'rgba(239, 68, 68, 0.05)' : (selectedOrderId === order.id ? 'rgba(74, 222, 128, 0.05)' : 'transparent'),
                                                opacity: hasMsgs || hasUnread ? 1 : 0.7,
                                                position: 'relative'
                                            }}
                                            onClick={() => setSelectedOrderId(order.id)}
                                        >
                                            {/* Archive/Hide button */}
                                            <button
                                                onClick={async (e) => {
                                                    e.stopPropagation();
                                                    if (window.confirm(`Clear all messages and remove ${order.customer} from this list?`)) {
                                                        try {
                                                            // Clear notifications first
                                                            await checkedFetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/orders/${order.id}/notifications`, {
                                                                method: 'DELETE',
                                                                headers: {
                                                                    'Authorization': `Bearer ${localStorage.getItem('rebooted_token')}`
                                                                }
                                                            });
                                                            // Then hide from chat
                                                            await checkedFetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/orders/${order.id}`, {
                                                                method: 'PATCH',
                                                                headers: {
                                                                    'Content-Type': 'application/json',
                                                                    'Authorization': `Bearer ${localStorage.getItem('rebooted_token')}`
                                                                },
                                                                body: JSON.stringify({ hideFromChat: true, notifications: [] })
                                                            });
                                                            // Update local state
                                                            setOrders(prev => prev.map(o => o.id === order.id ? { ...o, hideFromChat: true, notifications: [] } : o));
                                                            if (selectedOrderId === order.id) {
                                                                setSelectedOrderId(null);
                                                            }
                                                        } catch (err) {
                                                            console.error("Failed to archive conversation:", err);
                                                        }
                                                    }
                                                }}
                                                style={{
                                                    position: 'absolute',
                                                    top: '4px',
                                                    right: '4px',
                                                    width: '20px',
                                                    height: '20px',
                                                    borderRadius: '50%',
                                                    border: 'none',
                                                    background: 'var(--bg-subtle)',
                                                    color: 'var(--text-muted)',
                                                    cursor: 'pointer',
                                                    fontSize: '0.7rem',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    opacity: 0.6,
                                                    transition: 'all 0.2s'
                                                }}
                                                title="Clear & remove from list"
                                                onMouseEnter={(e) => { e.target.style.opacity = '1'; e.target.style.background = '#fee2e2'; e.target.style.color = '#dc2626'; }}
                                                onMouseLeave={(e) => { e.target.style.opacity = '0.6'; e.target.style.background = 'var(--bg-subtle)'; e.target.style.color = 'var(--text-muted)'; }}
                                            >
                                                ✕
                                            </button>
                                            {hasUnread && (
                                                <span style={{
                                                    position: 'absolute',
                                                    top: '-6px',
                                                    left: '-6px',
                                                    background: '#ef4444',
                                                    color: 'white',
                                                    borderRadius: '50%',
                                                    minWidth: '20px',
                                                    height: '20px',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    fontSize: '0.7rem',
                                                    fontWeight: '700',
                                                    border: '2px solid white',
                                                    animation: 'pulse 2s infinite'
                                                }}>
                                                    {unreadCount}
                                                </span>
                                            )}
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', paddingRight: '20px' }}>
                                                <div style={{ fontWeight: '800', fontSize: '0.85rem', color: hasUnread ? '#ef4444' : (selectedOrderId === order.id ? 'var(--primary)' : 'var(--text-main)'), display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                                    {order.isPinned && <span title="Pinned">📌</span>}
                                                    {order.chatColor && order.chatColor !== '#ffffff' && (
                                                        <span title={order.chatStatus} style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: order.chatColor, display: 'inline-block', flexShrink: 0 }}></span>
                                                    )}
                                                    {order.customer}
                                                </div>
                                                <div style={{ fontSize: '0.65rem', padding: '2px 6px', background: 'var(--bg-subtle)', borderRadius: '4px' }}>{order.id}</div>
                                            </div>
                                            <div style={{ fontSize: '0.75rem', opacity: 0.6, marginBottom: '0.5rem' }}>{order.device}</div>
                                            <div style={{ fontSize: '0.8rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: hasUnread ? '#ef4444' : 'var(--text-muted)', fontWeight: hasUnread ? '600' : '400' }}>
                                                {hasMsgs ? (order.notifications.slice(-1)[0].text) : 'No messages yet'}
                                            </div>
                                        </div>
                                    );
                                })}
                        </div>
                    </div>

                    {/* Chat Window */}
                    <div className="glass" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                        {selectedOrderId ? (() => {
                            const order = orders.find(o => o.id === selectedOrderId);
                            if (!order) return <div style={{ padding: '3rem', textAlign: 'center', opacity: 0.5 }}>Select an order to view chat details</div>;

                            return (
                                <>
                                    <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)', background: 'white', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                            <div>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', mb: '0.25rem' }}>
                                                    <h3 style={{ margin: 0, fontSize: '1.4rem' }}>{order.customer}</h3>
                                                    <span style={{ fontSize: '0.75rem', padding: '2px 8px', borderRadius: '12px', background: 'var(--bg-subtle)', border: '1px solid var(--border)', fontWeight: '600' }}>#{order.id}</span>
                                                </div>
                                                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                                                    {order.device} • <span style={{ color: 'var(--primary)', fontWeight: '600' }}>{order.status}</span>
                                                </div>
                                                {order.issue && (
                                                    <div style={{ marginTop: '0.5rem', display: 'inline-flex', alignItems: 'flex-start', gap: '0.4rem', background: 'rgba(255,107,0,0.08)', border: '1px solid rgba(255,107,0,0.2)', borderRadius: '8px', padding: '0.35rem 0.7rem' }}>
                                                        <span style={{ fontSize: '0.8rem' }}>🔧</span>
                                                        <span style={{ fontSize: '0.82rem', fontWeight: '600', lineHeight: 1.4, color: 'var(--text-main)' }}>{order.issue}</span>
                                                    </div>
                                                )}
                                            </div>
                                            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                                <input
                                                    type="color"
                                                    value={order.chatColor || '#ffffff'}
                                                    onChange={(e) => onUpdateOrder(selectedOrderId, { chatColor: e.target.value })}
                                                    style={{ width: '32px', height: '32px', padding: 0, border: 'none', borderRadius: '4px', cursor: 'pointer', background: 'transparent' }}
                                                    title="Color Code"
                                                />
                                                <select
                                                    value={order.chatStatus || 'Open'}
                                                    onChange={(e) => onUpdateOrder(selectedOrderId, { chatStatus: e.target.value })}
                                                    className="input glass"
                                                    style={{ padding: '0.4rem 0.5rem', fontSize: '0.8rem', maxWidth: '140px', margin: 0 }}
                                                >
                                                    <option value="Open">Open</option>
                                                    <option value="Important">Important</option>
                                                    <option value="In Progress">In Progress</option>
                                                    <option value="Waiting Customer">Waiting Customer</option>
                                                </select>
                                                <button
                                                    onClick={() => onUpdateOrder(selectedOrderId, { isPinned: !order.isPinned })}
                                                    className="btn glass"
                                                    style={{ padding: '0.4rem', fontSize: '1rem', background: order.isPinned ? 'rgba(234, 179, 8, 0.2)' : 'transparent', border: order.isPinned ? '1px solid #eab308' : '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                                    title={order.isPinned ? "Unpin thread" : "Pin thread"}
                                                >
                                                    📌
                                                </button>
                                                <div style={{ width: '1px', height: '24px', background: 'var(--border)', margin: '0 0.25rem' }}></div>
                                                <button
                                                    onClick={async () => {
                                                        if (window.confirm('Clear all messages for this order? This cannot be undone.')) {
                                                            try {
                                                                const res = await checkedFetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/orders/${selectedOrderId}/notifications`, {
                                                                    method: 'DELETE',
                                                                    headers: {
                                                                        'Authorization': `Bearer ${localStorage.getItem('rebooted_token')}`
                                                                    }
                                                                });
                                                                if (res.ok) {
                                                                    const updatedOrder = await res.json();
                                                                    setOrders(prev => prev.map(o => o.id === selectedOrderId ? { ...o, notifications: [] } : o));
                                                                }
                                                            } catch (err) {
                                                                console.error("Failed to clear messages:", err);
                                                            }
                                                        }
                                                    }}
                                                    className="btn"
                                                    style={{ padding: '0.5rem 0.8rem', fontSize: '0.8rem', background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5' }}
                                                    title="Clear all messages"
                                                >
                                                    🗑️ Clear
                                                </button>
                                                <button
                                                    onClick={() => { setSelectedOrderId(null); setActiveTab('orders'); }}
                                                    className="btn glass"
                                                    style={{ padding: '0.5rem 0.8rem', fontSize: '0.8rem' }}
                                                >
                                                    ← Back to Orders
                                                </button>
                                            </div>
                                        </div>

                                        <div style={{ display: 'flex', gap: '0.5rem', borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
                                            <button onClick={() => setChatView('messages')} style={{ padding: '0.5rem 1rem', fontSize: '0.85rem', borderRadius: '6px', border: 'none', background: chatView === 'messages' ? 'var(--primary)' : 'transparent', color: chatView === 'messages' ? 'white' : 'var(--text-main)', cursor: 'pointer', fontWeight: '600', transition: 'all 0.2s' }}>💬 Comms</button>
                                            <button onClick={() => setChatView('presets')} style={{ padding: '0.5rem 1rem', fontSize: '0.85rem', borderRadius: '6px', border: 'none', background: chatView === 'presets' ? 'var(--primary)' : 'transparent', color: chatView === 'presets' ? 'white' : 'var(--text-main)', cursor: 'pointer', fontWeight: '600', transition: 'all 0.2s' }}>⚡ Presets</button>
                                            <button onClick={() => setChatView('gallery')} style={{ padding: '0.5rem 1rem', fontSize: '0.85rem', borderRadius: '6px', border: 'none', background: chatView === 'gallery' ? 'var(--primary)' : 'transparent', color: chatView === 'gallery' ? 'white' : 'var(--text-main)', cursor: 'pointer', fontWeight: '600', transition: 'all 0.2s' }}>🖼️ Photos</button>
                                            <button onClick={() => setChatView('notes')} style={{ padding: '0.5rem 1rem', fontSize: '0.85rem', borderRadius: '6px', border: 'none', background: chatView === 'notes' ? '#7c3aed' : 'transparent', color: chatView === 'notes' ? 'white' : 'var(--text-main)', cursor: 'pointer', fontWeight: '600', transition: 'all 0.2s', position: 'relative' }}>
                                                🔒 Notes
                                                {(order.internalNotes || []).length > 0 && (
                                                    <span style={{ position: 'absolute', top: '-4px', right: '-4px', background: '#7c3aed', color: 'white', borderRadius: '50%', width: '16px', height: '16px', fontSize: '0.6rem', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', border: '2px solid white' }}>{(order.internalNotes || []).length}</span>
                                                )}
                                            </button>
                                        </div>
                                    </div>

                                    {/* Main Content Area */}
                                    <div style={{ flex: 1, backgroundColor: 'var(--bg-subtle)', overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>

                                        {/* VIEW: MESSAGES */}
                                        {chatView === 'messages' && (
                                            <>
                                                <div style={{ flex: 1, padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                                    {(order.notifications || []).length === 0 && (
                                                        <div style={{ textAlign: 'center', margin: '2rem 0', opacity: 0.4 }}>
                                                            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>💬</div>
                                                            <p>No conversation history yet.</p>
                                                        </div>
                                                    )}
                                                    {(order.notifications || []).map((msg, i) => {
                                                        const isStaff = msg.type !== 'CUSTOMER_REPLY';
                                                        return (
                                                            <div key={i} style={{
                                                                alignSelf: isStaff ? 'flex-end' : 'flex-start',
                                                                maxWidth: '75%',
                                                                display: 'flex',
                                                                flexDirection: 'column',
                                                                alignItems: isStaff ? 'flex-end' : 'flex-start',
                                                                marginBottom: '0.5rem'
                                                            }}>
                                                                <div style={{
                                                                    padding: '1rem 1.25rem',
                                                                    borderRadius: isStaff ? '24px 24px 4px 24px' : '24px 24px 24px 4px',
                                                                    fontSize: '0.95rem',
                                                                    lineHeight: '1.4',
                                                                    letterSpacing: '-0.01em',
                                                                    background: isStaff ? 'linear-gradient(135deg, #007AFF 0%, #5856D6 100%)' : 'rgba(255, 255, 255, 0.65)',
                                                                    color: isStaff ? 'white' : '#1c1c1e',
                                                                    backdropFilter: 'blur(20px) saturate(180%)',
                                                                    WebkitBackdropFilter: 'blur(20px) saturate(180%)',
                                                                    boxShadow: isStaff 
                                                                        ? '0 8px 32px rgba(0, 122, 255, 0.25), inset 0 1px 1px rgba(255, 255, 255, 0.4)' 
                                                                        : '0 8px 32px rgba(0, 0, 0, 0.05), inset 0 1px 1px rgba(255, 255, 255, 0.8)',
                                                                    border: isStaff ? '1px solid rgba(255, 255, 255, 0.1)' : '1px solid rgba(255, 255, 255, 0.4)',
                                                                    position: 'relative',
                                                                    zIndex: 1
                                                                }}>
                                                                    {msg.text}
                                                                </div>
                                                                <div style={{ 
                                                                    fontSize: '0.7rem', 
                                                                    marginTop: '6px', 
                                                                    opacity: 0.6,
                                                                    padding: '0 8px',
                                                                    fontWeight: '500'
                                                                }}>
                                                                    {isStaff ? 'Staff Sent' : 'Customer Reply'} • {msg.timestamp}
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>

                                                <div style={{ padding: '1.5rem', borderTop: '1px solid var(--border)', background: 'white' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                                                        <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Send via:</span>
                                                        <button
                                                            className="btn glass"
                                                            style={{ padding: '0.5rem 0.9rem', fontSize: '0.85rem', borderColor: chatUseWhatsApp ? 'var(--primary)' : 'var(--border)', color: chatUseWhatsApp ? 'var(--primary)' : 'var(--text-main)' }}
                                                            onClick={() => setChatUseWhatsApp(true)}
                                                        >
                                                            WhatsApp
                                                        </button>
                                                        <button
                                                            className="btn glass"
                                                            style={{ padding: '0.5rem 0.9rem', fontSize: '0.85rem', borderColor: !chatUseWhatsApp ? 'var(--primary)' : 'var(--border)', color: !chatUseWhatsApp ? 'var(--primary)' : 'var(--text-main)' }}
                                                            onClick={() => setChatUseWhatsApp(false)}
                                                        >
                                                            SMS
                                                        </button>
                                                        {!businessSettings.wasenderConfigured && (
                                                            <span style={{ fontSize: '0.8rem', color: '#f97316' }}>Wasender is not configured. SMS will be used.</span>
                                                        )}
                                                    </div>
                                                    <div style={{ display: 'flex', gap: '1rem' }}>
                                                        <input
                                                            type="text"
                                                            placeholder={`Message ${order.customer}...`}
                                                            value={tempSmsBody}
                                                            onChange={(e) => setTempSmsBody(e.target.value)}
                                                            style={{ flex: 1, padding: '1rem', borderRadius: '8px', border: '1px solid var(--border)', outline: 'none', background: 'var(--bg-subtle)', color: 'var(--text-main)', fontSize: '1rem' }}
                                                            onKeyPress={(e) => {
                                                                if (e.key === 'Enter') {
                                                                    const btn = e.target.nextSibling;
                                                                    if (btn) btn.click();
                                                                }
                                                            }}
                                                        />
                                                        <button
                                                            className="btn btn-primary"
                                                            style={{ padding: '0 1.5rem', fontSize: '1.2rem' }}
                                                            onClick={async () => {
                                                                if (!tempSmsBody.trim()) return;
                                                                let success = false;
                                                                if (chatUseWhatsApp && businessSettings.wasenderConfigured) {
                                                                    success = await handleSendOrderWhatsApp(order, tempSmsBody);
                                                                    if (success) {
                                                                        setTempSmsBody('');
                                                                    }
                                                                } else {
                                                                    success = await handleSendTwilioSMS(order.phone, tempSmsBody);
                                                                    if (success) {
                                                                        const history = order.notifications || [];
                                                                        onUpdateOrder(order.id, { notifications: [...history, { type: 'SMS', text: tempSmsBody, timestamp: new Date().toLocaleTimeString() }] });
                                                                        setTempSmsBody('');
                                                                    }
                                                                }
                                                            }}
                                                        >
                                                            ➤
                                                        </button>
                                                    </div>
                                                </div>
                                            </>
                                        )}

                                        {/* VIEW: PRESETS */}
                                        {chatView === 'presets' && (
                                            <div style={{ padding: '2rem' }}>
                                                <h4 style={{ marginBottom: '1.5rem', opacity: 0.7 }}>Tap a preset to insert text into the chat:</h4>
                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
                                                    {(businessSettings.smsPresets || []).map(preset => (
                                                        <div
                                                            key={preset.id}
                                                            onClick={() => {
                                                                setTempSmsBody(preset.text);
                                                                setChatView('messages');
                                                            }}
                                                            style={{
                                                                padding: '1.5rem',
                                                                background: 'white',
                                                                borderRadius: '12px',
                                                                border: '1px solid var(--border)',
                                                                cursor: 'pointer',
                                                                transition: 'all 0.2s ease',
                                                                boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)'
                                                            }}
                                                            className="gallery-item-hover"
                                                        >
                                                            <div style={{ fontWeight: '800', color: 'var(--primary)', marginBottom: '0.5rem', fontSize: '1rem' }}>{preset.label}</div>
                                                            <div style={{ fontSize: '0.9rem', opacity: 0.7, lineHeight: '1.4' }}>{preset.text}</div>
                                                        </div>
                                                    ))}
                                                    {(businessSettings.smsPresets || []).length === 0 && <div style={{ opacity: 0.5, gridColumn: '1/-1', textAlign: 'center', padding: '3rem' }}>No presets found. Go to Settings to add some!</div>}
                                                </div>
                                            </div>
                                        )}

                                        {/* VIEW: GALLERY */}
                                        {chatView === 'gallery' && (
                                            <div style={{ padding: '2rem' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                                                    <h4 style={{ margin: 0 }}>Repair Gallery</h4>
                                                    <span style={{ fontSize: '0.9rem', padding: '0.5rem 1rem', background: '#ecfdf5', color: '#059669', borderRadius: '20px', fontWeight: '600' }}>
                                                        {order.gallery?.length || 0} Photos Live
                                                    </span>
                                                </div>

                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '1.5rem' }}>
                                                    {(order.gallery || []).map((img, idx) => (
                                                        <div key={idx} style={{ position: 'relative', aspectRatio: '1', borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--border)', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }} className="gallery-item-hover">
                                                            <img src={img} alt="Repair" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                                            <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '0.5rem', background: 'rgba(0,0,0,0.6)', color: 'white', fontSize: '0.7rem', backdropFilter: 'blur(4px)' }}>
                                                                IMG_{idx + 1}
                                                            </div>
                                                        </div>
                                                    ))}

                                                    <label className="btn glass" style={{ aspectRatio: '1', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', border: '2px dashed var(--primary)', background: 'rgba(255,255,255,0.5)' }}>
                                                        <span style={{ fontSize: '3rem', color: 'var(--primary)', fontWeight: '200' }}>+</span>
                                                        <span style={{ fontSize: '1rem', fontWeight: '700', color: 'var(--text-main)' }}>Upload Photo</span>
                                                        <input
                                                                type="file"
                                                                accept="image/*"
                                                                multiple
                                                                style={{ display: 'none' }}
                                                                onChange={(e) => handleGalleryUpload(e, order.id)}
                                                            />
                                                    </label>
                                                </div>
                                            </div>
                                        )}

                                        {/* VIEW: NOTES */}
                                        {chatView === 'notes' && (
                                            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', flex: 1, overflowY: 'auto' }}>
                                                <div style={{ background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.2)', borderRadius: '10px', padding: '0.65rem 1rem', fontSize: '0.78rem', color: '#7c3aed', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                    🔒 Internal notes are only visible to staff — customers never see these.
                                                </div>
                                                {(order.internalNotes || []).length === 0 && (
                                                    <div style={{ textAlign: 'center', padding: '2rem 0', opacity: 0.4 }}>
                                                        <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>📝</div>
                                                        <p style={{ margin: 0 }}>No internal notes yet.</p>
                                                    </div>
                                                )}
                                                {(order.internalNotes || []).map((note, idx) => (
                                                    <div key={idx} style={{ background: 'white', border: '1px solid var(--border)', borderLeft: '4px solid #7c3aed', borderRadius: '8px', padding: '0.9rem 1rem' }}>
                                                        <div style={{ fontSize: '0.88rem', color: 'var(--text-main)', lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>{note.text}</div>
                                                        <div style={{ marginTop: '0.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>🧑‍🔧 {note.author} • {note.timestamp}</span>
                                                            <button
                                                                onClick={async () => {
                                                                    const res = await checkedFetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/orders/${order.id}/notes/${idx}`, {
                                                                        method: 'DELETE',
                                                                        headers: { 'Authorization': `Bearer ${localStorage.getItem('rebooted_token')}` }
                                                                    });
                                                                    if (res.ok) {
                                                                        const updated = await res.json();
                                                                        setOrders(prev => prev.map(o => o.id === order.id ? { ...o, internalNotes: updated.internalNotes } : o));
                                                                    }
                                                                }}
                                                                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.8rem', color: '#ef4444', opacity: 0.6, padding: '2px 6px' }}
                                                                title="Delete note"
                                                            >✕</button>
                                                        </div>
                                                    </div>
                                                ))}
                                                <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '0.6rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border)' }}>
                                                    <textarea
                                                        placeholder="Add a private staff note..."
                                                        value={noteText}
                                                        onChange={e => setNoteText(e.target.value)}
                                                        onKeyDown={async (e) => {
                                                            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && noteText.trim()) {
                                                                e.preventDefault();
                                                                const res = await checkedFetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/orders/${order.id}/notes`, {
                                                                    method: 'POST',
                                                                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('rebooted_token')}` },
                                                                    body: JSON.stringify({ text: noteText, author: user?.displayName || user?.username || 'Staff' })
                                                                });
                                                                if (res.ok) {
                                                                    const updated = await res.json();
                                                                    setOrders(prev => prev.map(o => o.id === order.id ? { ...o, internalNotes: updated.internalNotes } : o));
                                                                    setNoteText('');
                                                                }
                                                            }
                                                        }}
                                                        rows={3}
                                                        style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg-subtle)', color: 'var(--text-main)', fontSize: '0.9rem', resize: 'vertical', fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }}
                                                    />
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Ctrl+Enter to save</span>
                                                        <button
                                                            className="btn"
                                                            style={{ background: '#7c3aed', color: 'white', padding: '0.5rem 1.25rem', fontSize: '0.85rem' }}
                                                            onClick={async () => {
                                                                if (!noteText.trim()) return;
                                                                const res = await checkedFetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/orders/${order.id}/notes`, {
                                                                    method: 'POST',
                                                                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('rebooted_token')}` },
                                                                    body: JSON.stringify({ text: noteText, author: user?.displayName || user?.username || 'Staff' })
                                                                });
                                                                if (res.ok) {
                                                                    const updated = await res.json();
                                                                    setOrders(prev => prev.map(o => o.id === order.id ? { ...o, internalNotes: updated.internalNotes } : o));
                                                                    setNoteText('');
                                                                }
                                                            }}
                                                        >+ Add Note</button>
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                    </div>
                                </>
                            );
                        })() : (
                            <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', opacity: 0.4 }}>
                                <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>💬</div>
                                <h3 style={{ margin: 0 }}>Select an active thread</h3>
                                <p>Choose a customer from the left to start chatting.</p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {activeTab === 'whatsapp' && (
                <div className="glass animate-fade-in" style={{ padding: '1rem', overflowX: 'auto' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.5rem', borderBottom: '1px solid var(--border)', flexWrap: 'wrap', gap: '1rem' }}>
                        <div>
                            <h3 style={{ margin: 0 }}>WhatsApp Messaging</h3>
                            <p style={{ opacity: 0.75, margin: '0.5rem 0 0 0' }}>Send messages through Wasender and review delivery status.</p>
                        </div>
                        <button
                            className="btn"
                            style={{ padding: '0.75rem 1.25rem', background: 'var(--accent)', color: 'white' }}
                            onClick={() => setActiveTab('orders')}
                        >
                            Back to Repairs
                        </button>
                    </div>

                    <div style={{ display: 'grid', gap: '1rem', marginTop: '1rem' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '1rem', alignItems: 'end' }}>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Customer Phone</label>
                                <input
                                    type="text"
                                    value={whatsAppPhone}
                                    onChange={(e) => setWhatsAppPhone(e.target.value)}
                                    placeholder="+441234567890"
                                    className="input-tracking"
                                    style={{ width: '100%', padding: '0.9rem 1rem', borderRadius: '12px', border: '1px solid var(--border)', background: 'var(--bg-subtle)', color: 'var(--text-main)' }}
                                />
                                <p style={{ margin: '0.5rem 0 0 0', opacity: 0.75, fontSize: '0.85rem' }}>You can load the phone number from a selected order, or type a new one.</p>
                            </div>
                            <button
                                className="btn"
                                style={{ minWidth: '220px', background: 'var(--primary)', color: 'white' }}
                                onClick={() => {
                                    const selectedOrder = orders.find(o => o.id === selectedOrderId);
                                    if (selectedOrder?.phone) {
                                        setWhatsAppPhone(selectedOrder.phone);
                                    }
                                }}
                            >
                                Load Selected Order Number
                            </button>
                        </div>
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Message</label>
                            <textarea
                                value={whatsAppText}
                                onChange={(e) => setWhatsAppText(e.target.value)}
                                placeholder="Type the WhatsApp message to send"
                                rows={6}
                                className="input-tracking"
                                style={{ width: '100%', padding: '1rem', borderRadius: '12px', border: '1px solid var(--border)', background: 'var(--bg-subtle)', color: 'var(--text-main)', resize: 'vertical', fontFamily: 'inherit' }}
                            />
                        </div>
                        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
                            <button
                                className="btn"
                                style={{ padding: '0.9rem 1.5rem', background: 'var(--primary)', color: 'white' }}
                                onClick={handleSendWhatsApp}
                                disabled={isWhatsAppSending}
                            >
                                {isWhatsAppSending ? 'Sending...' : 'Send WhatsApp Message'}
                            </button>
                            {whatsAppError && <span style={{ color: '#ef4444', opacity: 0.9 }}>{whatsAppError}</span>}
                        </div>

                        <div style={{ marginTop: '1.5rem' }}>
                            <h4 style={{ marginBottom: '0.75rem' }}>Message History</h4>
                            {whatsAppHistory.length === 0 ? (
                                <div style={{ padding: '2rem', borderRadius: '12px', border: '1px solid var(--border)', background: 'var(--bg-subtle)', color: 'var(--text-muted)' }}>
                                    No WhatsApp sends yet. Use the form above to dispatch a message.
                                </div>
                            ) : (
                                <div style={{ display: 'grid', gap: '1rem' }}>
                                    {whatsAppHistory.map(item => (
                                        <div key={item.id} style={{ padding: '1rem', borderRadius: '12px', border: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                                                <div>
                                                    <div style={{ fontWeight: 700 }}>{item.phone}</div>
                                                    <div style={{ opacity: 0.75, fontSize: '0.85rem' }}>{item.createdAt}</div>
                                                </div>
                                                <div style={{ fontWeight: 700, color: item.status === 'Sent' ? '#16a34a' : item.status === 'Sending' ? '#0284c7' : '#dc2626' }}>
                                                    {item.status}
                                                </div>
                                            </div>
                                            <p style={{ margin: '0.75rem 0 0 0', whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{item.text}</p>
                                            {item.error && <div style={{ marginTop: '0.75rem', color: '#dc2626', fontSize: '0.9rem' }}>Error: {item.error}</div>}
                                            {item.result && <div style={{ marginTop: '0.75rem', fontSize: '0.9rem', opacity: 0.8 }}>Response: {typeof item.result === 'string' ? item.result : JSON.stringify(item.result)}</div>}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'completed' && (
                <div className="glass animate-fade-in" style={{ padding: '1rem', overflowX: 'auto' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.5rem', borderBottom: '1px solid var(--border)', flexWrap: 'wrap', gap: '1rem' }}>
                        <h3 style={{ margin: 0 }}>Archived Completed Jobs</h3>
                        <div style={{ position: 'relative', minWidth: '300px' }}>
                            <input
                                type="text"
                                placeholder="Search by Order ID, Customer, or Device..."
                                className="input-tracking"
                                style={{ maxWidth: '100%', paddingLeft: '3rem' }}
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                            <span style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', opacity: 0.5 }}>🔍</span>
                        </div>
                    </div>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                        <thead>
                            <tr style={{ borderBottom: '1px solid var(--border)' }}>
                                <th style={{ padding: '1rem' }}>Order ID</th>
                                <th style={{ padding: '1rem' }}>Customer</th>
                                <th style={{ padding: '1rem' }}>Device</th>
                                <th style={{ padding: '1rem' }}>Issue</th>
                                <th style={{ padding: '1rem' }}>Status</th>
                                <th style={{ padding: '1rem' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {(() => {
                                const completedOrders = orders.filter(o => {
                                    if (o.status !== 'Collected') return false;
                                    if (!searchTerm) return true;
                                    const term = searchTerm.toLowerCase();
                                    return o.customer.toLowerCase().includes(term) ||
                                        o.id.toLowerCase().includes(term) ||
                                        o.device.toLowerCase().includes(term);
                                });

                                if (completedOrders.length === 0) {
                                    return (
                                        <tr>
                                            <td colSpan="6" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                                                {searchTerm ? 'No completed repairs match your search.' : 'No completed repairs yet.'}
                                            </td>
                                        </tr>
                                    );
                                }

                                return completedOrders.map(order => (
                                    <tr key={order.id} style={{ borderBottom: '1px solid var(--border)' }}>
                                        <td style={{ padding: '1.5rem 1rem', fontWeight: '600', color: 'var(--text-muted)' }}>{order.id}</td>
                                        <td style={{ padding: '1.5rem 1rem' }}>{order.customer}</td>
                                        <td style={{ padding: '1.5rem 1rem' }}>{order.device}</td>
                                        <td style={{ padding: '1.5rem 1rem', fontSize: '0.9rem' }}>{order.issue}</td>
                                        <td style={{ padding: '1.5rem 1rem' }}>
                                            <span style={{ padding: '6px 14px', borderRadius: '20px', fontSize: '0.85rem', fontWeight: '600', background: '#f1f5f9', color: '#475569' }}>
                                                Collected
                                            </span>
                                        </td>
                                        <td style={{ padding: '1.5rem 1rem' }}>
                                            <button
                                                className="btn glass"
                                                style={{ fontSize: '0.8rem', padding: '0.5rem 1rem' }}
                                                onClick={() => {
                                                    if (window.confirm(`Reopen order ${order.id} for warranty? This will move it back to active jobs.`)) {
                                                        updateStatus(order.id, 'In Progress');
                                                        setActiveTab('orders');
                                                        setFilterCategory('All');
                                                        setSearchTerm('');
                                                    }
                                                }}
                                            >
                                                ↻ Reopen
                                            </button>
                                        </td>
                                    </tr>
                                ));
                            })()}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Customer Profiles Tab */}
            {activeTab === 'customers' && (() => {
                // Build customer profiles from all orders (active + completed)
                const profileMap = {};
                [...orders].forEach(o => {
                    const key = (o.phone || o.email || o.customer || '').trim().toLowerCase();
                    if (!key) return;
                    if (!profileMap[key]) {
                        profileMap[key] = {
                            name: o.customer,
                            phone: o.phone || '',
                            email: o.email || '',
                            jobs: [],
                            totalSpend: 0,
                            devices: new Set(),
                        };
                    }
                    profileMap[key].jobs.push(o);
                    profileMap[key].totalSpend += (o.price || 0);
                    if (o.device) profileMap[key].devices.add(o.device);
                });

                const profiles = Object.values(profileMap)
                    .sort((a, b) => b.jobs.length - a.jobs.length)
                    .filter(p => {
                        if (!customerSearch) return true;
                        const t = customerSearch.toLowerCase();
                        return p.name.toLowerCase().includes(t) || p.phone.includes(t) || p.email.toLowerCase().includes(t);
                    });

                const selected = selectedCustomer ? profileMap[selectedCustomer] : null;

                return (
                    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                        {/* ── Portal Sign-ups Panel ── */}
                        <div className="glass" style={{ borderRadius: '14px', overflow: 'hidden' }}>
                            <div
                                onClick={() => setShowPortalSignups(v => !v)}
                                style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '1rem 1.25rem', cursor: 'pointer', borderBottom: showPortalSignups ? '1px solid var(--border)' : 'none', userSelect: 'none' }}
                            >
                                <span style={{ fontSize: '1.1rem' }}>🌐</span>
                                <div style={{ flex: 1 }}>
                                    <span style={{ fontWeight: '700', fontSize: '0.95rem' }}>Portal Sign-ups</span>
                                    <span style={{ marginLeft: '0.6rem', fontSize: '0.72rem', fontWeight: '700', background: 'rgba(255,107,0,0.12)', color: 'var(--primary)', borderRadius: '100px', padding: '2px 8px' }}>{portalSignups.length} registered</span>
                                </div>
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', transform: showPortalSignups ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', display: 'inline-block' }}>▼</span>
                            </div>
                            {showPortalSignups && (
                                <div style={{ overflowX: 'auto' }}>
                                    {portalSignups.length === 0 ? (
                                        <div style={{ padding: '2rem', textAlign: 'center', opacity: 0.4 }}>No portal accounts created yet.</div>
                                    ) : (
                                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '560px' }}>
                                            <thead>
                                                <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-subtle)' }}>
                                                    {['Name', 'Email', 'Phone', 'Signed Up', 'Linked Jobs'].map(h => (
                                                        <th key={h} style={{ padding: '0.7rem 1rem', fontSize: '0.72rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>{h}</th>
                                                    ))}
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {portalSignups.map((u, i) => {
                                                    const linkedJobs = orders.filter(o => o.email && o.email.toLowerCase() === u.email.toLowerCase()).length;
                                                    return (
                                                        <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                                                            <td style={{ padding: '0.75rem 1rem', fontWeight: '600', fontSize: '0.9rem' }}>{u.name}</td>
                                                            <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>{u.email}</td>
                                                            <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>{u.phone || '—'}</td>
                                                            <td style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                                                {u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                                                            </td>
                                                            <td style={{ padding: '0.75rem 1rem' }}>
                                                                {linkedJobs > 0
                                                                    ? <span style={{ fontSize: '0.75rem', fontWeight: '700', background: 'rgba(255,107,0,0.1)', color: 'var(--primary)', borderRadius: '100px', padding: '3px 9px' }}>⚡ {linkedJobs} job{linkedJobs !== 1 ? 's' : ''}</span>
                                                                    : <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>None yet</span>
                                                                }
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* ── Customer Order Profiles ── */}
                        <div style={{ display: 'grid', gridTemplateColumns: selected ? '340px 1fr' : '1fr', gap: '1.5rem', alignItems: 'start' }}>
                        {/* Customer list */}
                        <div className="glass" style={{ padding: '1.25rem', maxHeight: '80vh', overflowY: 'auto' }}>
                            <div style={{ marginBottom: '1rem', position: 'relative' }}>
                                <span style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', opacity: 0.4 }}>🔍</span>
                                <input
                                    type="text"
                                    className="input-tracking"
                                    placeholder="Search customers..."
                                    value={customerSearch}
                                    onChange={e => setCustomerSearch(e.target.value)}
                                    style={{ width: '100%', maxWidth: '100%', paddingLeft: '2.5rem' }}
                                />
                            </div>
                            {profiles.length === 0 && <div style={{ textAlign: 'center', opacity: 0.4, padding: '2rem' }}>No customers found.</div>}
                            {profiles.map((p, i) => {
                                const key = (p.phone || p.email || p.name || '').trim().toLowerCase();
                                const isSelected = selectedCustomer === key;
                                const activeJobs = p.jobs.filter(j => j.status !== 'Collected').length;
                                return (
                                    <div
                                        key={i}
                                        onClick={() => setSelectedCustomer(isSelected ? null : key)}
                                        style={{ padding: '1rem', borderRadius: '10px', marginBottom: '0.5rem', cursor: 'pointer', border: isSelected ? '2px solid var(--primary)' : '1px solid var(--border)', background: isSelected ? 'rgba(255,107,0,0.05)' : 'var(--card-bg)', transition: 'all 0.15s' }}
                                    >
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                            <div>
                                                <div style={{ fontWeight: '700', fontSize: '0.95rem' }}>{p.name}</div>
                                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>{p.phone || p.email}</div>
                                            </div>
                                            <div style={{ textAlign: 'right' }}>
                                                <div style={{ fontWeight: '800', color: 'var(--primary)', fontSize: '0.9rem' }}>£{p.totalSpend}</div>
                                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{p.jobs.length} job{p.jobs.length !== 1 ? 's' : ''}</div>
                                            </div>
                                        </div>
                                        {activeJobs > 0 && (
                                            <div style={{ marginTop: '0.4rem' }}>
                                                <span style={{ fontSize: '0.68rem', fontWeight: '700', background: 'rgba(255,107,0,0.12)', color: 'var(--primary)', borderRadius: '6px', padding: '2px 8px' }}>⚡ {activeJobs} active</span>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        {/* Customer detail */}
                        {selected && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                {/* Header */}
                                <div className="glass" style={{ padding: '1.5rem' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
                                        <div>
                                            <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: '800' }}>{selected.name}</h2>
                                            <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.25rem' }}>{selected.phone && <span>📞 {selected.phone} &nbsp;</span>}{selected.email && <span>✉️ {selected.email}</span>}</div>
                                        </div>
                                        <button onClick={() => setSelectedCustomer(null)} className="btn glass" style={{ padding: '0.4rem 0.9rem', fontSize: '0.8rem' }}>✕ Close</button>
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '1rem', marginTop: '1.25rem' }}>
                                        {[
                                            { label: 'Total Spend', value: `£${selected.totalSpend}`, color: 'var(--primary)' },
                                            { label: 'Total Jobs', value: selected.jobs.length, color: 'var(--text-main)' },
                                            { label: 'Active Jobs', value: selected.jobs.filter(j => j.status !== 'Collected').length, color: '#f97316' },
                                            { label: 'Devices', value: selected.devices.size, color: '#06C167' },
                                        ].map((s, i) => (
                                            <div key={i} style={{ background: 'var(--bg-subtle)', borderRadius: '10px', padding: '0.85rem 1rem' }}>
                                                <div style={{ fontSize: '1.4rem', fontWeight: '800', color: s.color }}>{s.value}</div>
                                                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.2rem', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{s.label}</div>
                                            </div>
                                        ))}
                                    </div>
                                    {selected.devices.size > 0 && (
                                        <div style={{ marginTop: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                                            {[...selected.devices].map((d, i) => <span key={i} style={{ fontSize: '0.75rem', padding: '3px 10px', background: 'var(--border)', borderRadius: '100px', color: 'var(--text-main)' }}>{d}</span>)}
                                        </div>
                                    )}
                                </div>

                                {/* Repair history */}
                                <div className="glass" style={{ padding: '1.25rem' }}>
                                    <h3 style={{ margin: '0 0 1rem', fontSize: '1rem', fontWeight: '700' }}>Repair History</h3>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                                        {selected.jobs.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)).map((job, i) => {
                                            const done = job.status === 'Collected';
                                            return (
                                                <div key={i} style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start', padding: '0.9rem 1rem', borderRadius: '8px', background: 'var(--bg-subtle)', border: `1px solid ${done ? 'var(--border)' : 'rgba(255,107,0,0.2)'}` }}>
                                                    <div style={{ flex: 1, minWidth: 0 }}>
                                                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                                                            <span style={{ fontSize: '0.78rem', fontWeight: '700', color: 'var(--primary)' }}>{job.id}</span>
                                                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{job.device}</span>
                                                            {job.issue && <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>— {job.issue}</span>}
                                                        </div>
                                                        <div style={{ marginTop: '0.25rem', display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                                                            <span style={{ fontSize: '0.72rem', padding: '2px 8px', borderRadius: '6px', background: done ? 'rgba(6,193,103,0.1)' : 'rgba(255,107,0,0.1)', color: done ? '#06C167' : 'var(--primary)', fontWeight: '600' }}>{job.status}</span>
                                                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>£{job.price || 0}</span>
                                                        </div>
                                                    </div>
                                                    <button
                                                        className="btn"
                                                        onClick={() => { setSelectedOrderId(job.id); setActiveTab('chat'); }}
                                                        style={{ fontSize: '0.72rem', padding: '4px 10px', background: 'var(--primary)', color: 'white', whiteSpace: 'nowrap', flexShrink: 0 }}
                                                    >Open</button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        )}
                        </div>
                    </div>
                );
            })()}

            {/* Analytics Tab */}
            {activeTab === 'analytics' && (
                <div className="animate-fade-in">
                    {(() => {
                        const now = new Date();
                        const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);

                        // MTD Data (Collected Only)
                        const mtdOrders = orders.filter(o => o.status === 'Collected' && new Date(o.createdAt) >= thisMonthStart);
                        const mtdSales = mtdOrders.reduce((acc, o) => acc + (o.price || 0), 0);
                        const mtdProfit = mtdOrders.reduce((acc, o) => acc + ((o.price || 0) - (o.cost || 0)), 0);
                        const avgTicket = mtdOrders.length > 0 ? (mtdSales / mtdOrders.length).toFixed(2) : "0.00";
                        const mtdMargin = mtdSales > 0 ? Math.round((mtdProfit / mtdSales) * 100) : 0;

                        // Weekly Trend (Last 7 Days)
                        const last7Days = [...Array(7)].map((_, i) => {
                            const d = new Date();
                            d.setDate(d.getDate() - (6 - i));
                            d.setHours(0, 0, 0, 0);
                            return d;
                        });

                        const dailyRevenue = last7Days.map(date => {
                            const nextDay = new Date(date);
                            nextDay.setDate(date.getDate() + 1);

                            return orders
                                .filter(o => o.status === 'Collected' && new Date(o.createdAt) >= date && new Date(o.createdAt) < nextDay)
                                .reduce((acc, o) => acc + (o.price || 0), 0);
                        });

                        const maxDailyRev = Math.max(...dailyRevenue, 100);

                        // Category Breakdown
                        const catMap = {};
                        orders.forEach(o => {
                            const cat = o.category || 'Other';
                            catMap[cat] = (catMap[cat] || 0) + 1;
                        });
                        const topCats = Object.entries(catMap)
                            .sort((a, b) => b[1] - a[1])
                            .slice(0, 4)
                            .map(([label, count]) => ({ label, count }));
                        const maxCatCount = Math.max(...topCats.map(c => c.count), 1);

                        return (
                            <>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '2rem', marginBottom: '3rem' }}>
                                    <div className="glass" style={{ padding: '2rem', background: 'var(--primary)', color: 'white' }}>
                                        <div style={{ fontSize: '0.8rem', fontWeight: '800', opacity: 0.8, marginBottom: '0.5rem' }}>TOTAL SALES (MTD)</div>
                                        <div style={{ fontSize: '2.5rem', fontWeight: '900' }}>£{mtdSales}</div>
                                        <div style={{ fontSize: '0.8rem', fontWeight: '600' }}>{mtdOrders.length} Repairs Collected</div>
                                    </div>
                                    <div className="glass" style={{ padding: '2rem' }}>
                                        <div style={{ fontSize: '0.8rem', fontWeight: '800', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>GROSS PROFIT (MTD)</div>
                                        <div style={{ fontSize: '2.5rem', fontWeight: '900', color: '#ff6b00' }}>£{mtdProfit}</div>
                                        <div style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--success)' }}>{mtdMargin}% Margin</div>
                                    </div>
                                    <div className="glass" style={{ padding: '2rem' }}>
                                        <div style={{ fontSize: '0.8rem', fontWeight: '800', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>AVG TICKET SIZE</div>
                                        <div style={{ fontSize: '2.5rem', fontWeight: '900' }}>£{avgTicket}</div>
                                        <div style={{ fontSize: '0.8rem', fontWeight: '600', color: '#ff8533' }}>Average per repair</div>
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '2rem', flexWrap: 'wrap' }}>
                                    {/* Revenue Chart */}
                                    <div className="glass" style={{ padding: '2rem' }}>
                                        <h3 style={{ marginBottom: '2rem' }}>Weekly Revenue Trend</h3>
                                        <div style={{ height: '300px', display: 'flex', alignItems: 'flex-end', gap: '1rem', paddingBottom: '2rem', borderBottom: '1px solid var(--border)', position: 'relative' }}>
                                            {dailyRevenue.map((val, i) => (
                                                <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                                                    <div style={{
                                                        width: '100%',
                                                        height: `${(val / maxDailyRev) * 100}%`,
                                                        background: i === 6 ? 'var(--primary)' : 'rgba(255, 107, 0, 0.5)',
                                                        borderRadius: '6px 6px 0 0',
                                                        transition: 'height 1s ease-out',
                                                        position: 'relative',
                                                        minHeight: val > 0 ? '5px' : '0'
                                                    }}>
                                                        {val > 0 && <div style={{ position: 'absolute', top: '-25px', left: '50%', transform: 'translateX(-50%)', fontSize: '0.7rem', fontWeight: '700', opacity: 0.6 }}>£{val}</div>}
                                                    </div>
                                                    <div style={{ fontSize: '0.7rem', fontWeight: '700', color: 'var(--text-muted)' }}>
                                                        {last7Days[i].toLocaleDateString([], { weekday: 'short' }).charAt(0)}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Top Categories */}
                                    <div className="glass" style={{ padding: '2rem' }}>
                                        <h3 style={{ marginBottom: '2rem' }}>Top Repair Types</h3>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                                            {topCats.length > 0 ? topCats.map((cat, i) => (
                                                <div key={i}>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: '700', marginBottom: '0.5rem' }}>
                                                        <span>{cat.label}</span>
                                                        <span>{cat.count}</span>
                                                    </div>
                                                    <div style={{ height: '8px', width: '100%', background: 'rgba(148, 163, 184, 0.1)', borderRadius: '4px', overflow: 'hidden' }}>
                                                        <div style={{ height: '100%', width: `${(cat.count / maxCatCount) * 100}%`, background: '#ff6b00' }} />
                                                    </div>
                                                </div>
                                            )) : (
                                                <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem', padding: '2rem' }}>
                                                    No repair data available yet.
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </>
                        );
                    })()}
                </div>
            )}

            {/* Calendar Tab */}
            {activeTab === 'calendar' && (
                <div className="animate-fade-in">
                    <div className="glass" style={{ padding: '2rem', display: 'flex', flexWrap: 'wrap', gap: '2rem' }}>
                        <div style={{ flex: '1 1 300px', width: '100%', maxWidth: '350px', margin: '0 auto' }}>
                            <h3 style={{ marginBottom: '1rem' }}>Select Date</h3>
                            <div className="custom-datepicker-wrapper">
                                <DatePicker
                                    selected={calendarDate}
                                    onChange={(date) => setCalendarDate(date)}
                                    inline
                                />
                            </div>
                        </div>
                        <div style={{ flex: '1 1 300px', minWidth: '300px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                                <h3 style={{ margin: 0 }}>Appointments for {calendarDate.toDateString()}</h3>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                    <button onClick={async () => {
                                        if (!confirm(`Block all remaining slots for ${calendarDate.toDateString()}?`)) return;
                                        const slots = ["09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM", "12:00 PM", "12:30 PM", "01:00 PM", "01:30 PM", "02:00 PM", "02:30 PM", "03:00 PM", "03:30 PM", "04:00 PM", "04:30 PM", "05:00 PM"];
                                        const results = await Promise.allSettled(slots.filter(slot => !appointments.some(a => a.timeSlot === slot)).map(slot => checkedFetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/appointments`, {
                                            method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('rebooted_token')}` },
                                            body: JSON.stringify({ date: calendarDate, timeSlot: slot, serviceType: 'BLOCKED' })
                                        })));
                                        if (results.some(r => r.status === 'rejected')) setActionError('Some slots could not be blocked. Review the updated schedule and retry.');
                                        setCalendarVersion(v => v + 1);
                                    }} className="btn" style={{ background: '#ef4444', color: 'white', fontSize: '0.8rem' }}>Block Day</button>
                                </div>
                            </div>

                            {/* Block Slot Selector */}
                            <div style={{ marginBottom: '1rem', display: 'flex', gap: '0.5rem' }}>
                                <select id="blockSlotSelect" className="input-tracking" style={{ padding: '0.4rem', fontSize: '0.9rem' }}>
                                    {[
                                        "09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM",
                                        "12:00 PM", "12:30 PM", "01:00 PM", "01:30 PM", "02:00 PM", "02:30 PM",
                                        "03:00 PM", "03:30 PM", "04:00 PM", "04:30 PM", "05:00 PM"
                                    ].map(slot => (
                                        <option key={slot} value={slot}>{slot}</option>
                                    ))}
                                </select>
                                <button onClick={async () => {
                                    const slot = document.getElementById('blockSlotSelect').value;
                                    if (!slot) return;
                                    try {
                                        await checkedFetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/appointments`, {
                                            method: 'POST',
                                            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('rebooted_token')}` },
                                            body: JSON.stringify({
                                                date: calendarDate,
                                                timeSlot: slot,
                                                serviceType: 'BLOCKED'
                                            })
                                        });
                                        setCalendarVersion(v => v + 1);
                                    } catch (e) { alert('Failed to block.'); }
                                }} className="btn" style={{ background: '#f59e0b', color: 'white', fontSize: '0.8rem' }}>Block</button>
                            </div>

                            <div style={{ display: 'grid', gap: '1rem' }}>
                                {appointments.length === 0 ? (
                                    <p style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>No bookings for this date.</p>
                                ) : (
                                    appointments.map(app => (
                                        <div key={app._id} className="glass" style={{
                                            padding: '1rem',
                                            borderLeft: `4px solid ${app.serviceType === 'BLOCKED' ? '#ef4444' : 'var(--primary)'}`,
                                            background: app.serviceType === 'BLOCKED' ? '#fef2f2' : 'white'
                                        }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                                                <span style={{ fontWeight: '700', fontSize: '1.1rem' }}>{app.timeSlot}</span>
                                                <span className={`status-badge status-${app.status?.toLowerCase() || 'pending'}`} style={{
                                                    background: app.serviceType === 'BLOCKED' ? '#ef4444' : undefined,
                                                    color: app.serviceType === 'BLOCKED' ? 'white' : undefined
                                                }}>
                                                    {app.serviceType === 'BLOCKED' ? 'BLOCKED' : app.serviceType}
                                                </span>
                                            </div>
                                            {app.serviceType !== 'BLOCKED' && (
                                                <>
                                                    <div style={{ fontWeight: '600' }}>{app.customerName}</div>
                                                    <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>{app.contact}</div>
                                                </>
                                            )}
                                            {app.notes && <div style={{ fontSize: '0.85rem', marginTop: '0.5rem', fontStyle: 'italic' }}>Note: {app.notes}</div>}

                                            <div style={{ marginTop: '0.5rem', textAlign: 'right' }}>
                                                <button
                                                    className="btn"
                                                    style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem', background: '#fee2e2', color: '#dc2626' }}
                                                    onClick={async () => {
                                                        if (app.bookingRequest) { setActiveTab('requests'); return; }
                                                        if (confirm('Delete/Unblock this slot?')) {
                                                            await checkedFetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/appointments/${app._id}`, {
                                                                method: 'DELETE',
                                                                headers: { 'Authorization': `Bearer ${user?.token || localStorage.getItem('rebooted_token')}` }
                                                            });
                                                            setCalendarVersion(v => v + 1);
                                                        }
                                                    }}
                                                >
                                                    {app.bookingRequest ? 'Review booking' : app.serviceType === 'BLOCKED' ? 'Unblock' : 'Cancel'}
                                                </button>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>


                        </div>
                    </div>
                </div>
            )}

            {/* Inventory Tab */}
            {activeTab === 'inventory' && (
                <div className="animate-fade-in">
                    <div className="glass" style={{ padding: '2rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                            <h3>Parts & Assets Inventory</h3>
                            <button className="btn btn-primary" onClick={() => setShowAddInventory(!showAddInventory)}>
                                {showAddInventory ? '× Cancel' : '+ Add New Stock'}
                            </button>
                        </div>

                        {showAddInventory && (
                            <form onSubmit={handleAddInventory} className="glass animate-fade-in" style={{ padding: '2rem', marginBottom: '2rem', background: 'var(--bg-subtle)' }}>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', marginBottom: '0.5rem' }}>ITEM NAME</label>
                                        <input
                                            type="text"
                                            className="input-tracking"
                                            placeholder="e.g. iPhone 13 Screen"
                                            value={newItem.item}
                                            onChange={(e) => setNewItem({ ...newItem, item: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', marginBottom: '0.5rem' }}>CATEGORY</label>
                                        <select
                                            className="input-tracking"
                                            style={{ width: '100%', padding: '0.75rem' }}
                                            value={newItem.category}
                                            onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
                                        >
                                            <option>Screens</option>
                                            <option>Batteries</option>
                                            <option>Charging</option>
                                            <option>Misc</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', marginBottom: '0.5rem' }}>STOCK LEVEL</label>
                                        <input
                                            type="number"
                                            className="input-tracking"
                                            value={newItem.stock}
                                            onChange={(e) => setNewItem({ ...newItem, stock: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', marginBottom: '0.5rem' }}>COST (£)</label>
                                        <input
                                            type="number"
                                            className="input-tracking"
                                            value={newItem.cost}
                                            onChange={(e) => setNewItem({ ...newItem, cost: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', marginBottom: '0.5rem' }}>SELL PRICE (£)</label>
                                        <input
                                            type="number"
                                            className="input-tracking"
                                            value={newItem.price}
                                            onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                                        <button type="submit" className="btn btn-primary" style={{ width: '100%', height: '48px' }}>Add to Inventory</button>
                                    </div>
                                </div>
                            </form>
                        )}
                        <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0 10px' }}>
                            <thead>
                                <tr style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                                    <th style={{ padding: '1rem' }}>Item</th>
                                    <th style={{ padding: '1rem' }}>Category</th>
                                    <th style={{ padding: '1rem' }}>Stock</th>
                                    <th style={{ padding: '1rem' }}>Financials</th>
                                    <th style={{ padding: '1rem' }}>Alerts</th>
                                    <th style={{ padding: '1rem' }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {inventory.map(item => (
                                    <tr key={item.id} className="glass" style={{ background: 'var(--card-bg)', borderRadius: '12px' }}>
                                        <td style={{ padding: '1.5rem 1rem', fontWeight: '700' }}>{item.item}</td>
                                        <td style={{ padding: '1.5rem 1rem' }}>
                                            <span style={{ padding: '4px 10px', background: 'var(--bg-subtle)', borderRadius: '6px', fontSize: '0.75rem' }}>{item.category}</span>
                                        </td>
                                        <td style={{ padding: '1.5rem 1rem' }}>
                                            {editingItemId === item.id ? (
                                                <input
                                                    type="number"
                                                    value={item.stock}
                                                    onChange={(e) => handleUpdateInventoryLocal(item.id, 'stock', e.target.value)}
                                                    style={{ width: '80px', padding: '0.5rem', borderRadius: '4px', border: '2px solid var(--primary)', background: 'var(--card-bg)', color: 'var(--text-main)', fontWeight: '800', fontSize: '1.2rem' }}
                                                    autoFocus
                                                />
                                            ) : (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                                    <span style={{ fontWeight: '800', fontSize: '1.2rem' }}>{item.stock}</span>
                                                    <div style={{ height: '6px', width: '60px', background: 'var(--bg-subtle)', borderRadius: '3px', position: 'relative' }}>
                                                        <div style={{ position: 'absolute', top: 0, left: 0, height: '100%', width: `${Math.min(item.stock * 5, 100)}%`, background: item.stock < 5 ? '#ef4444' : 'var(--success)', borderRadius: '3px' }}></div>
                                                    </div>
                                                </div>
                                            )}
                                        </td>
                                        <td style={{ padding: '1.5rem 1rem' }}>
                                            {editingItemId === item.id ? (
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                                    <input
                                                        type="number"
                                                        value={item.price}
                                                        onChange={(e) => handleUpdateInventoryLocal(item.id, 'price', e.target.value)}
                                                        placeholder="Sell Price"
                                                        style={{ width: '100px', padding: '0.3rem', borderRadius: '4px', border: '1px solid var(--border)', background: 'var(--card-bg)', color: 'var(--text-main)' }}
                                                    />
                                                    <input
                                                        type="number"
                                                        value={item.cost}
                                                        onChange={(e) => handleUpdateInventoryLocal(item.id, 'cost', e.target.value)}
                                                        placeholder="Business Cost"
                                                        style={{ width: '100px', padding: '0.3rem', borderRadius: '4px', border: '1px solid var(--border)', background: 'var(--card-bg)', color: 'var(--text-main)' }}
                                                    />
                                                </div>
                                            ) : (
                                                <>
                                                    <div style={{ fontSize: '0.9rem', fontWeight: '600' }}>Sell: £{item.price}</div>
                                                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Cost: £{item.cost}</div>
                                                </>
                                            )}
                                        </td>
                                        <td style={{ padding: '1.5rem 1rem' }}>
                                            {item.stock < 5 && (
                                                <span style={{ color: '#ef4444', fontWeight: '800', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>⚠️ REORDER SOON</span>
                                            )}
                                        </td>
                                        <td style={{ padding: '1.5rem 1rem' }}>
                                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                                <button
                                                    className="btn glass"
                                                    style={{ padding: '0.5rem', background: editingItemId === item.id ? 'var(--primary)' : 'var(--bg-subtle)', border: '1px solid var(--border)', fontSize: '1.2rem' }}
                                                    onClick={() => setEditingItemId(editingItemId === item.id ? null : item.id)}
                                                    title={editingItemId === item.id ? "Save" : "Edit Item"}
                                                >
                                                    {editingItemId === item.id ? '✓' : '✏️'}
                                                </button>
                                                <button
                                                    className="btn glass"
                                                    style={{ padding: '0.5rem', background: 'var(--bg-subtle)', border: '1px solid var(--border)', fontSize: '1.2rem' }}
                                                    onClick={() => handleDeleteInventory(item.id)}
                                                    title="Delete Item"
                                                >
                                                    🗑️
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Settings Tab */}
            {activeTab === 'settings' && (
                <div className="animate-fade-in">
                    <div className="glass" style={{ padding: '3rem', maxWidth: '800px' }}>
                        <h2 style={{ marginBottom: '2rem' }}>Business Settings</h2>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                            <div className="glass" style={{ padding: '2rem', borderLeft: '4px solid var(--accent)' }}>
                                <h3 style={{ fontSize: '1rem', marginBottom: '1.5rem', color: 'var(--accent)' }}>Your Profile</h3>
                                <div style={{ marginBottom: '1rem' }}>
                                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', fontSize: '0.8rem' }}>Display Name (How we greet you)</label>
                                    <div style={{ display: 'flex', gap: '1rem' }}>
                                        <input
                                            type="text"
                                            className="input-tracking"
                                            style={{ maxWidth: '300px' }}
                                            value={editName}
                                            onChange={(e) => setEditName(e.target.value)}
                                        />
                                        <button
                                            className="btn btn-primary"
                                            onClick={() => onUpdateUser(user.username, { displayName: editName })}
                                        >
                                            Save Name
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '800', fontSize: '0.8rem', opacity: 0.6 }}>BUSINESS SMS NUMBER (DISPLAY ONLY)</label>
                                <div style={{ display: 'flex', gap: '1rem' }}>
                                    <input
                                        type="text"
                                        className="input-tracking"
                                        style={{ maxWidth: '300px' }}
                                        value={businessSettings.smsNumber}
                                        onChange={(e) => setBusinessSettings({ ...businessSettings, smsNumber: e.target.value })}
                                    />
                                    <button
                                        className="btn btn-primary"
                                        onClick={() => onUpdateSettings({ smsNumber: businessSettings.smsNumber })}
                                    >
                                        Save Number
                                    </button>
                                    <div style={{ padding: '1rem', background: 'var(--bg-subtle)', borderRadius: '8px', fontSize: '0.8rem', flex: 1 }}>
                                        ✅ Customers will see this number on invoices.
                                    </div>
                                </div>
                            </div>

                            <div className="glass" style={{ padding: '2rem', background: 'rgba(255, 107, 0, 0.05)', border: '1px solid var(--primary)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                                    <div>
                                        <h3 style={{ fontSize: '1rem', margin: 0, color: 'var(--primary)' }}>Twilio SMS Integration</h3>
                                        <p style={{ margin: '0.75rem 0 0 0', opacity: 0.75, fontSize: '0.95rem' }}>Use Twilio if Wasender is not available or for fallback SMS notifications.</p>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                                        <div style={{ padding: '0.5rem 0.75rem', borderRadius: '999px', background: businessSettings.wasenderConfigured ? '#22c55e' : '#f97316', color: 'white', fontWeight: 700, fontSize: '0.85rem' }}>
                                            {businessSettings.wasenderConfigured ? 'Wasender Enabled' : 'Wasender Disabled'}
                                        </div>
                                        <button
                                            className="btn btn-secondary"
                                            disabled={!businessSettings.wasenderConfigured || isTestingWasender}
                                            onClick={handleTestWasenderConnection}
                                            style={{ fontSize: '0.85rem', padding: '0.55rem 0.9rem' }}
                                        >
                                            {isTestingWasender ? 'Testing...' : 'Test Wasender Connection'}
                                        </button>
                                        {!businessSettings.wasenderConfigured && (
                                            <div style={{ fontSize: '0.8rem', opacity: 0.8 }}>Set <strong>WASENDER_API_KEY</strong> in Vercel / server env.</div>
                                        )}
                                    </div>
                                    {wasenderTestStatus && (
                                        <div style={{ marginTop: '0.75rem', fontSize: '0.9rem', color: wasenderTestStatus.success ? '#16a34a' : '#dc2626' }}>
                                            {wasenderTestStatus.message}
                                        </div>
                                    )}
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                                    <div>
                                        <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', fontSize: '0.8rem' }}>Twilio Account SID</label>
                                        <input
                                            type="text"
                                            className="input-tracking"
                                            style={{ maxWidth: '100%', fontSize: '0.9rem' }}
                                            placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                                            value={businessSettings.twilioSid}
                                            onChange={(e) => setBusinessSettings({ ...businessSettings, twilioSid: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', fontSize: '0.8rem' }}>Twilio Auth Token / Secret</label>
                                        <input
                                            type="password"
                                            className="input-tracking"
                                            style={{ maxWidth: '100%', fontSize: '0.9rem' }}
                                            placeholder="Your Twilio Auth Token"
                                            value={businessSettings.twilioAuthToken}
                                            onChange={(e) => setBusinessSettings({ ...businessSettings, twilioAuthToken: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', fontSize: '0.8rem' }}>Twilio Phone Number</label>
                                        <input
                                            type="text"
                                            className="input-tracking"
                                            style={{ maxWidth: '100%', fontSize: '0.9rem' }}
                                            placeholder="+1234567890"
                                            value={businessSettings.twilioNumber}
                                            onChange={(e) => setBusinessSettings({ ...businessSettings, twilioNumber: e.target.value })}
                                        />
                                    </div>
                                    <button
                                        className="btn btn-primary"
                                        style={{ marginTop: '1rem' }}
                                        onClick={() => onUpdateSettings({
                                            twilioSid: businessSettings.twilioSid,
                                            twilioAuthToken: businessSettings.twilioAuthToken,
                                            twilioNumber: businessSettings.twilioNumber
                                        })}
                                    >
                                        Save Twilio Config
                                    </button>
                                </div>
                            </div>

                        </div>
                    </div>

                    <div className="glass" style={{ padding: '2rem', borderLeft: '4px solid #ef4444' }}>
                        <h3 style={{ fontSize: '1rem', marginBottom: '1.5rem', color: '#ef4444' }}>Security & Privacy</h3>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                                <p style={{ fontWeight: '600', marginBottom: '0.25rem' }}>Account Password</p>
                                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>It's a good idea to use a strong password that you don't use elsewhere</p>
                            </div>
                            <button
                                className="btn glass"
                                style={{ borderColor: 'var(--border)' }}
                                onClick={() => setShowPasswordChange(true)}
                            >
                                Change Password
                            </button>
                        </div>
                    </div>

                    <div>
                        <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '800', fontSize: '0.8rem', opacity: 0.6 }}>COMPANY DETAILS (FOR INVOICES)</label>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                            <input
                                type="text"
                                className="input-tracking"
                                placeholder="Company Name"
                                value={businessSettings.companyName}
                                onChange={(e) => setBusinessSettings({ ...businessSettings, companyName: e.target.value })}
                            />
                            <input
                                type="text"
                                className="input-tracking"
                                placeholder="Company Address"
                                value={businessSettings.companyAddress}
                                onChange={(e) => setBusinessSettings({ ...businessSettings, companyAddress: e.target.value })}
                            />
                        </div>
                        <button
                            className="btn btn-primary"
                            onClick={() => onUpdateSettings({
                                companyName: businessSettings.companyName,
                                companyAddress: businessSettings.companyAddress
                            })}
                        >
                            Save Company Details
                        </button>
                    </div>

                    <div style={{ padding: '2rem', borderTop: '1px solid var(--border)', marginTop: '2rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h3 style={{ fontSize: '1rem', color: 'var(--primary)' }}>Manage SMS Presets</h3>
                            <button className="btn glass" onClick={() => setIsEditingPresets(!isEditingPresets)}>
                                {isEditingPresets ? 'Done Editing' : 'Edit Presets'}
                            </button>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            {(businessSettings.smsPresets || []).map(preset => (
                                <div key={preset.id} className="glass" style={{ padding: '1rem', display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
                                    <div style={{ flex: 1 }}>
                                        {isEditingPresets ? (
                                            <>
                                                <input
                                                    type="text"
                                                    className="input-tracking"
                                                    style={{ marginBottom: '0.5rem', fontWeight: '800' }}
                                                    value={preset.label}
                                                    onChange={(e) => {
                                                        const updated = businessSettings.smsPresets.map(p => p.id === preset.id ? { ...p, label: e.target.value } : p);
                                                        setBusinessSettings({ ...businessSettings, smsPresets: updated });
                                                    }}
                                                />
                                                <textarea
                                                    className="input-tracking"
                                                    style={{ minHeight: '60px', fontSize: '0.85rem' }}
                                                    value={preset.text}
                                                    onChange={(e) => {
                                                        const updated = businessSettings.smsPresets.map(p => p.id === preset.id ? { ...p, text: e.target.value } : p);
                                                        setBusinessSettings({ ...businessSettings, smsPresets: updated });
                                                    }}
                                                />
                                            </>
                                        ) : (
                                            <>
                                                <div style={{ fontWeight: '800', marginBottom: '0.25rem' }}>{preset.label}</div>
                                                <div style={{ fontSize: '0.85rem', opacity: 0.7 }}>{preset.text}</div>
                                            </>
                                        )}
                                    </div>
                                    {isEditingPresets && (
                                        <button
                                            onClick={() => {
                                                const updated = businessSettings.smsPresets.filter(p => p.id !== preset.id);
                                                onUpdateSettings({ smsPresets: updated });
                                            }}
                                            style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.5rem' }}
                                        >
                                            🗑️
                                        </button>
                                    )}
                                </div>
                            ))}

                            {isEditingPresets && (
                                <button
                                    className="btn btn-primary"
                                    onClick={() => {
                                        onUpdateSettings({ smsPresets: businessSettings.smsPresets });
                                        setIsEditingPresets(false);
                                    }}
                                >
                                    Save Changes to Presets
                                </button>
                            )}

                            <div className="glass" style={{ padding: '1.5rem', background: 'var(--bg-subtle)', border: '1px dashed var(--border)' }}>
                                <h4 style={{ fontSize: '0.8rem', marginBottom: '1rem' }}>Add New Preset</h4>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                    <input
                                        type="text"
                                        className="input-tracking"
                                        placeholder="Preset Label (e.g. Parts Delayed)"
                                        value={newPreset.label}
                                        onChange={(e) => setNewPreset({ ...newPreset, label: e.target.value })}
                                    />
                                    <textarea
                                        className="input-tracking"
                                        style={{ minHeight: '80px' }}
                                        placeholder="Message Text..."
                                        value={newPreset.text}
                                        onChange={(e) => setNewPreset({ ...newPreset, text: e.target.value })}
                                    />
                                    <button
                                        className="btn btn-primary"
                                        onClick={() => {
                                            if (!newPreset.label || !newPreset.text) return;
                                            const presets = businessSettings.smsPresets || [];
                                            const updated = [...presets, { id: Date.now(), ...newPreset }];
                                            onUpdateSettings({ smsPresets: updated });
                                            setNewPreset({ label: '', text: '' });
                                        }}
                                    >
                                        + Add Preset
                                    </button>
                                </div>
                            </div>

                            <div className="glass" style={{ padding: '1.5rem', background: 'var(--bg-subtle)', border: '1px dashed var(--border)', marginTop: '2rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                    <div>
                                        <h4 style={{ fontSize: '0.9rem', margin: 0, fontWeight: 800 }}>WhatsApp Message Templates</h4>
                                        <p style={{ margin: '0.5rem 0 0 0', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Create reusable WhatsApp templates for customer confirmations and updates.</p>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                    {(businessSettings.whatsappTemplates || []).map(preset => (
                                        <div key={preset.id} className="glass" style={{ padding: '1rem', display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
                                            <div style={{ flex: 1 }}>
                                                {isEditingPresets ? (
                                                    <>
                                                        <input
                                                            type="text"
                                                            className="input-tracking"
                                                            style={{ marginBottom: '0.5rem', fontWeight: '800' }}
                                                            value={preset.label}
                                                            onChange={(e) => {
                                                                const updated = (businessSettings.whatsappTemplates || []).map(p => p.id === preset.id ? { ...p, label: e.target.value } : p);
                                                                setBusinessSettings({ ...businessSettings, whatsappTemplates: updated });
                                                            }}
                                                        />
                                                        <textarea
                                                            className="input-tracking"
                                                            style={{ minHeight: '60px', fontSize: '0.85rem' }}
                                                            value={preset.text}
                                                            onChange={(e) => {
                                                                const updated = (businessSettings.whatsappTemplates || []).map(p => p.id === preset.id ? { ...p, text: e.target.value } : p);
                                                                setBusinessSettings({ ...businessSettings, whatsappTemplates: updated });
                                                            }}
                                                        />
                                                    </>
                                                ) : (
                                                    <>
                                                        <div style={{ fontWeight: '800', marginBottom: '0.25rem' }}>{preset.label}</div>
                                                        <div style={{ fontSize: '0.85rem', opacity: 0.7, whiteSpace: 'pre-wrap' }}>{preset.text}</div>
                                                    </>
                                                )}
                                            </div>
                                            {isEditingPresets && (
                                                <button
                                                    onClick={() => {
                                                        const updated = (businessSettings.whatsappTemplates || []).filter(p => p.id !== preset.id);
                                                        onUpdateSettings({ whatsappTemplates: updated });
                                                    }}
                                                    style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.5rem' }}
                                                >
                                                    🗑️
                                                </button>
                                            )}
                                        </div>
                                    ))}

                                    {isEditingPresets && (
                                        <button
                                            className="btn btn-primary"
                                            onClick={() => onUpdateSettings({ whatsappTemplates: businessSettings.whatsappTemplates || [] })}
                                        >
                                            Save WhatsApp Templates
                                        </button>
                                    )}

                                    <div className="glass" style={{ padding: '1.5rem', background: 'var(--bg-subtle)', border: '1px dashed var(--border)' }}>
                                        <h4 style={{ fontSize: '0.8rem', marginBottom: '1rem' }}>Add New WhatsApp Template</h4>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                            <input
                                                type="text"
                                                className="input-tracking"
                                                placeholder="Template Label (e.g. Appointment Confirmed)"
                                                value={newWhatsAppPreset.label}
                                                onChange={(e) => setNewWhatsAppPreset({ ...newWhatsAppPreset, label: e.target.value })}
                                            />
                                            <textarea
                                                className="input-tracking"
                                                style={{ minHeight: '80px' }}
                                                placeholder="Template text..."
                                                value={newWhatsAppPreset.text}
                                                onChange={(e) => setNewWhatsAppPreset({ ...newWhatsAppPreset, text: e.target.value })}
                                            />
                                            <button
                                                className="btn btn-primary"
                                                onClick={() => {
                                                    if (!newWhatsAppPreset.label || !newWhatsAppPreset.text) return;
                                                    const presets = businessSettings.whatsappTemplates || [];
                                                    const updated = [...presets, { id: Date.now(), ...newWhatsAppPreset }];
                                                    onUpdateSettings({ whatsappTemplates: updated });
                                                    setNewWhatsAppPreset({ label: '', text: '' });
                                                }}
                                            >
                                                + Add WhatsApp Template
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Business Hours */}
                            <div className="glass" style={{ padding: '1.5rem', background: 'var(--bg-subtle)', border: '1px dashed var(--border)', marginTop: '2rem' }}>
                                <h4 style={{ fontSize: '0.9rem', marginBottom: '1rem', fontWeight: '800' }}>Business Hours</h4>
                                {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(day => {
                                    const daySettings = (businessSettings.businessHours && businessSettings.businessHours[day]) ? businessSettings.businessHours[day] : { isOpen: true, open: '09:00', close: '17:00' };
                                    return (
                                        <div key={day} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', paddingBottom: '0.5rem', borderBottom: '1px solid #e2e8f0', flexWrap: 'wrap', gap: '0.5rem' }}>
                                            <div style={{ fontWeight: '600', width: '100px', fontSize: '0.9rem' }}>{day}</div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.9rem' }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={daySettings.isOpen !== false}
                                                        onChange={(e) => {
                                                            const currentHours = businessSettings.businessHours || {};
                                                            const newHours = {
                                                                ...currentHours,
                                                                [day]: { ...daySettings, isOpen: e.target.checked }
                                                            };
                                                            onUpdateSettings({ businessHours: newHours });
                                                        }}
                                                    />
                                                    {daySettings.isOpen !== false ? 'Open' : 'Closed'}
                                                </label>
                                                {daySettings.isOpen !== false && (
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        <input
                                                            type="time"
                                                            value={daySettings.open || '09:00'}
                                                            onChange={(e) => {
                                                                const currentHours = businessSettings.businessHours || {};
                                                                const newHours = {
                                                                    ...currentHours,
                                                                    [day]: { ...daySettings, open: e.target.value }
                                                                };
                                                                onUpdateSettings({ businessHours: newHours });
                                                            }}
                                                            className="input-tracking"
                                                            style={{ padding: '0.3rem', fontSize: '0.8rem', width: 'auto' }}
                                                        />
                                                        <span style={{ fontSize: '0.8rem', opacity: 0.6 }}>to</span>
                                                        <input
                                                            type="time"
                                                            value={daySettings.close || '17:00'}
                                                            onChange={(e) => {
                                                                const currentHours = businessSettings.businessHours || {};
                                                                const newHours = {
                                                                    ...currentHours,
                                                                    [day]: { ...daySettings, close: e.target.value }
                                                                };
                                                                onUpdateSettings({ businessHours: newHours });
                                                            }}
                                                            className="input-tracking"
                                                            style={{ padding: '0.3rem', fontSize: '0.8rem', width: 'auto' }}
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Digital Invoice Modal */}
            {
                showInvoice && selectedOrderId && (() => {
                    const order = orders.find(o => o.id === selectedOrderId);
                    if (!order) return null;
                    return (
                        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.8)', zIndex: 3000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}>
                            <div className="glass animate-fade-in" style={{ background: 'white', maxWidth: '800px', width: '100%', padding: '4rem', color: '#1e293b', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4rem' }}>
                                    <div>
                                        <h2 style={{ fontSize: '2rem', fontWeight: '900', color: 'var(--primary)' }}>{businessSettings.companyName.toUpperCase()}</h2>
                                        <p style={{ fontSize: '0.8rem', opacity: 0.6 }}>{businessSettings.companyAddress}</p>
                                    </div>
                                    <div style={{ textAlign: 'right' }}>
                                        <h3 style={{ fontSize: '1.5rem', fontWeight: '800' }}>INVOICE</h3>
                                        <p style={{ fontSize: '0.9rem' }}>#{order.id}</p>
                                        <p style={{ fontSize: '0.8rem', opacity: 0.6 }}>{new Date().toLocaleDateString()}</p>
                                    </div>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4rem', marginBottom: '4rem' }}>
                                    <div>
                                        <h4 style={{ fontSize: '0.7rem', fontWeight: '900', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>BILL TO:</h4>
                                        <div style={{ fontWeight: '700' }}>{order.customer}</div>
                                        <div style={{ fontSize: '0.9rem' }}>{order.email}</div>
                                        <div style={{ fontSize: '0.9rem' }}>{order.phone}</div>
                                    </div>
                                    <div>
                                        <h4 style={{ fontSize: '0.7rem', fontWeight: '900', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>REPAIR DETAILS:</h4>
                                        <div style={{ fontWeight: '700' }}>{order.device}</div>
                                        <div style={{ fontSize: '0.9rem' }}>{order.issue}</div>
                                    </div>
                                </div>
                                <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '4rem' }}>
                                    <thead>
                                        <tr style={{ background: '#f1f5f9', borderBottom: '2px solid #cbd5e1' }}>
                                            <th style={{ padding: '1rem', textAlign: 'left' }}>Description</th>
                                            <th style={{ padding: '1rem', textAlign: 'right' }}>Total</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr>
                                            <td style={{ padding: '1.5rem 1rem', borderBottom: '1px solid #e2e8f0' }}>Professional Repair Service: {order.device} ({order.issue})</td>
                                            <td style={{ padding: '1.5rem 1rem', textAlign: 'right', borderBottom: '1px solid #e2e8f0', fontWeight: '700' }}>£{order.price}</td>
                                        </tr>
                                    </tbody>
                                </table>
                                <div style={{ textAlign: 'right' }}>
                                    <div style={{ fontSize: '0.9rem', opacity: 0.6 }}>Total Amount Due:</div>
                                    <div style={{ fontSize: '2.5rem', fontWeight: '900', color: 'var(--primary)' }}>£{order.price}</div>
                                </div>
                                <div style={{ marginTop: '4rem', display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
                                    <button className="btn" onClick={() => setShowInvoice(false)}>Close</button>
                                    <button className="btn btn-primary" onClick={() => window.print()}>Download PDF</button>
                                </div>
                            </div>
                        </div>
                    );
                })()
            }

            {/* Floating Chat Widget */}
            {/* <div style={{
                position: 'fixed',
                bottom: '2rem',
                left: '2rem',
                zIndex: 4000,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start'
            }}> */}
            {isChatOpen && (
                <div className="glass animate-fade-in" style={{
                    width: '380px',
                    height: '500px',
                    background: 'var(--card-bg)',
                    display: 'flex',
                    flexDirection: 'column',
                    marginBottom: '1rem',
                    overflow: 'hidden',
                    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                    border: '1px solid var(--border)'
                }}>
                    {/* Chat Header */}
                    <div style={{
                        padding: '1.25rem',
                        background: 'var(--primary)',
                        color: 'white',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                    }}>
                        <div>
                            <h4 style={{ margin: 0, fontSize: '0.9rem' }}>
                                {selectedOrderId ? `Chat: ${selectedOrderId}` : 'Customer Messaging'}
                            </h4>
                            <div style={{ fontSize: '0.7rem', opacity: 0.8 }}>Live Support Overview</div>
                        </div>
                        <button onClick={() => setIsChatOpen(false)} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', fontSize: '1.2rem' }}>×</button>
                    </div>

                    {/* Thread Selector / Order Search */}
                    {!selectedOrderId ? (
                        <div style={{ flex: 1, padding: '1rem', overflowY: 'auto' }}>
                            <p style={{ fontSize: '0.8rem', opacity: 0.6, marginBottom: '1rem' }}>Select a customer thread to reply:</p>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                {orders.filter(o => (o.notifications || []).length > 0).slice(0, 10).map(o => (
                                    <div
                                        key={o.id}
                                        onClick={() => setSelectedOrderId(o.id)}
                                        style={{
                                            padding: '0.75rem',
                                            borderRadius: '8px',
                                            border: '1px solid var(--border)',
                                            cursor: 'pointer',
                                            background: 'var(--bg-subtle)'
                                        }}
                                        className="gallery-item-hover"
                                    >
                                        <div style={{ fontWeight: '700', fontSize: '0.8rem' }}>{o.customer}</div>
                                        <div style={{ fontSize: '0.7rem', opacity: 0.6 }}>{o.device} • {o.id}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : (() => {
                        const order = orders.find(o => o.id === selectedOrderId);
                        if (!order) return null;
                        return (
                            <>
                                <div style={{
                                    padding: '0.75rem 1rem',
                                    borderBottom: '1px solid var(--border)',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    background: 'rgba(0,0,0,0.02)'
                                }}>
                                    <div style={{ fontSize: '0.75rem', fontWeight: '700' }}>{order.customer}</div>
                                    <button
                                        onClick={() => setSelectedOrderId(null)}
                                        style={{ background: 'none', border: 'none', fontSize: '0.7rem', color: 'var(--primary)', cursor: 'pointer', fontWeight: '700' }}
                                    >
                                        ← Back to Threads
                                    </button>
                                </div>

                                {/* Action Tabs */}
                                <div style={{ padding: '0 1rem', display: 'flex', gap: '0.5rem', marginBottom: '0.5rem', marginTop: '0.5rem' }}>
                                    <button onClick={() => setChatView('messages')} style={{ flex: 1, padding: '0.4rem', fontSize: '0.7rem', borderRadius: '6px', border: 'none', background: chatView === 'messages' ? 'var(--primary)' : '#e2e8f0', color: chatView === 'messages' ? 'white' : 'inherit', cursor: 'pointer' }}>Conversation</button>
                                    <button onClick={() => setChatView('presets')} style={{ flex: 1, padding: '0.4rem', fontSize: '0.7rem', borderRadius: '6px', border: 'none', background: chatView === 'presets' ? 'var(--primary)' : '#e2e8f0', color: chatView === 'presets' ? 'white' : 'inherit', cursor: 'pointer' }}>⚡ Presets</button>
                                    <button onClick={() => setChatView('gallery')} style={{ flex: 1, padding: '0.4rem', fontSize: '0.7rem', borderRadius: '6px', border: 'none', background: chatView === 'gallery' ? 'var(--primary)' : '#e2e8f0', color: chatView === 'gallery' ? 'white' : 'inherit', cursor: 'pointer' }}>🖼️ Gallery</button>
                                </div>

                                {/* Content Area Based on View */}
                                {chatView === 'messages' && (
                                    <>
                                        <div style={{
                                            flex: 1,
                                            padding: '1rem',
                                            overflowY: 'auto',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '0.75rem',
                                            background: 'var(--bg-subtle)'
                                        }}>
                                            {(order.notifications || []).map((msg, idx) => {
                                                const isStaff = msg.type !== 'CUSTOMER_REPLY';
                                                return (
                                                    <div key={idx} style={{
                                                        alignSelf: isStaff ? 'flex-end' : 'flex-start',
                                                        maxWidth: '85%',
                                                        display: 'flex',
                                                        flexDirection: 'column',
                                                        alignItems: isStaff ? 'flex-end' : 'flex-start'
                                                    }}>
                                                        <div style={{
                                                            padding: '0.6rem 0.9rem',
                                                            background: isStaff ? 'var(--primary)' : 'white',
                                                            color: isStaff ? 'white' : 'var(--text-main)',
                                                            borderRadius: isStaff ? '12px 12px 0 12px' : '12px 12px 12px 0',
                                                            fontSize: '0.8rem',
                                                            boxShadow: '0 2px 4px rgba(0,0,0,0.05)',
                                                            border: isStaff ? 'none' : '1px solid var(--border)'
                                                        }}>
                                                            {msg.text}
                                                        </div>
                                                        <div style={{ fontSize: '0.6rem', marginTop: '2px', opacity: 0.5 }}>
                                                            {msg.timestamp}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>

                                        {/* Chat Input */}
                                        <div style={{ padding: '1rem', borderTop: '1px solid var(--border)' }}>
                                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                                <input
                                                    type="text"
                                                    className="input-tracking"
                                                    placeholder="Type a reply..."
                                                    style={{ flex: 1, padding: '0.6rem', fontSize: '0.8rem' }}
                                                    value={tempSmsBody}
                                                    onChange={(e) => setTempSmsBody(e.target.value)}
                                                    onKeyPress={(e) => {
                                                        if (e.key === 'Enter') {
                                                            const btn = e.target.nextSibling;
                                                            if (btn) btn.click();
                                                        }
                                                    }}
                                                />
                                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                                    <button
                                                        className="btn btn-primary"
                                                        style={{ padding: '0.5rem 1rem', fontSize: '1.2rem' }}
                                                        title="Send SMS"
                                                        onClick={async () => {
                                                            if (!tempSmsBody.trim()) return;
                                                            const success = await handleSendTwilioSMS(order.phone, tempSmsBody);
                                                            if (success) {
                                                                const history = order.notifications || [];
                                                                onUpdateOrder(order.id, { notifications: [...history, { type: 'SMS', text: tempSmsBody, timestamp: new Date().toLocaleTimeString() }] });
                                                                setTempSmsBody('');
                                                            } else {
                                                                // If SMS fails or config missing, try Push fallback or just log
                                                                console.log("SMS failed or not configured.");
                                                                // We could still add to history if we assume manual? No.
                                                            }
                                                        }}
                                                    >
                                                        ➤ SMS
                                                    </button>
                                                    <button
                                                        className="btn"
                                                        style={{ padding: '0.5rem 1rem', fontSize: '1.2rem', background: 'var(--accent)', color: 'white' }}
                                                        title="Send Push Notification"
                                                        onClick={async () => {
                                                            if (!tempSmsBody.trim()) return;
                                                            const success = await handleSendPush(order.id, tempSmsBody);
                                                            if (success) {
                                                                const history = order.notifications || [];
                                                                // Add PUSH type to history
                                                                onUpdateOrder(order.id, { notifications: [...history, { type: 'PUSH', text: tempSmsBody, timestamp: new Date().toLocaleTimeString() }] });
                                                                setTempSmsBody('');
                                                            }
                                                        }}
                                                    >
                                                        🔔 App
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </>
                                )
                                }

                                {chatView === 'presets' && (
                                    <div style={{ flex: 1, padding: '1rem', overflowY: 'auto', background: 'var(--bg-subtle)' }}>
                                        <p style={{ fontSize: '0.8rem', fontWeight: '700', marginBottom: '1rem' }}>Tap to Insert Preset:</p>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                            {(businessSettings.smsPresets || []).map(preset => (
                                                <div
                                                    key={preset.id}
                                                    onClick={() => {
                                                        setTempSmsBody(preset.text);
                                                        setChatView('messages');
                                                    }}
                                                    style={{
                                                        padding: '0.75rem',
                                                        background: 'white',
                                                        borderRadius: '8px',
                                                        border: '1px solid var(--border)',
                                                        cursor: 'pointer',
                                                        fontSize: '0.8rem'
                                                    }}
                                                    className="gallery-item-hover"
                                                >
                                                    <div style={{ fontWeight: '700', color: 'var(--primary)' }}>{preset.label}</div>
                                                    <div style={{ fontSize: '0.7rem', opacity: 0.7, marginTop: '2px' }}>{preset.text}</div>
                                                </div>
                                            ))}
                                            {(businessSettings.smsPresets || []).length === 0 && <p style={{ fontSize: '0.8rem', opacity: 0.5 }}>No presets configured in Settings.</p>}
                                        </div>
                                    </div>
                                )}

                                {chatView === 'gallery' && (
                                    <div style={{ flex: 1, padding: '1rem', overflowY: 'auto', background: 'var(--bg-subtle)' }}>
                                        <p style={{ fontSize: '0.8rem', fontWeight: '700', marginBottom: '1rem' }}>Repair Gallery (Visible to Customer):</p>
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                                            {(order.gallery || []).map((img, idx) => (
                                                <div key={idx} style={{ position: 'relative', width: '80px', height: '80px', borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--border)', boxShadow: '0 2px 5px rgba(0,0,0,0.1)' }}>
                                                    <img src={img} alt="Repair" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                                </div>
                                            ))}
                                            <label className="btn glass" style={{ width: '80px', height: '80px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', border: '2px dashed var(--primary)', background: 'rgba(255,255,255,0.5)' }}>
                                                <span style={{ fontSize: '1.5rem', color: 'var(--primary)' }}>+</span>
                                                <span style={{ fontSize: '0.6rem', fontWeight: '700' }}>Upload</span>
                                                <input
                                                    type="file"
                                                    accept="image/*"
                                                    multiple
                                                    style={{ display: 'none' }}
                                                    onChange={(e) => handleGalleryUpload(e, order.id)}
                                                />
                                            </label>
                                        </div>
                                        <p style={{ fontSize: '0.7rem', marginTop: '1rem', opacity: 0.6 }}>
                                            Photos uploaded here appear instantly on the customer's tracking page.
                                        </p>
                                    </div>
                                )}
                            </>
                        );
                    })()}
                </div>
            )
            }

            {/* Toggle Button */}
            {/* <button
                onClick={() => setIsChatOpen(!isChatOpen)}
                style={{
                    width: '60px',
                    height: '60px',
                    borderRadius: '30px',
                    background: 'var(--primary)',
                    color: 'white',
                    border: 'none',
                    fontSize: '1.8rem',
                    cursor: 'pointer',
                    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'transform 0.2s ease'
                }}
                onMouseEnter={(e) => e.target.style.transform = 'scale(1.1)'}
                onMouseLeave={(e) => e.target.style.transform = 'scale(1)'}
            >
                {isChatOpen ? '×' : '💬'}
            </button> 
        </div> */}

            {/* Password Change Modal Overlay */}
            {
                showPasswordChange && (
                    <div style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: 'rgba(15, 23, 42, 0.95)',
                        backdropFilter: 'blur(8px)',
                        zIndex: 2000,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '2rem'
                    }}>
                        <div className="glass animate-fade-in" style={{ padding: '3rem', maxWidth: '400px', width: '100%', background: 'var(--card-bg)' }}>
                            <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                                <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>🛡️</div>
                                <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>Security Update</h2>
                                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                                    {mustChangePassword
                                        ? "You are using a default password. Please choose a new secure password to continue."
                                        : "Update your account password to keep your dashboard secure."}
                                </p>
                            </div>

                            <form onSubmit={async (e) => {
                                e.preventDefault();
                                if (passwords.new.length < 6) {
                                    setPassError('Password must be at least 6 characters');
                                } else if (passwords.new !== passwords.confirm) {
                                    setPassError('Passwords do not match');
                                } else {
                                    try {
                                        const res = await checkedFetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/users/${user.username}/password`, {
                                            method: 'PATCH',
                                            headers: {
                                                'Content-Type': 'application/json',
                                                'Authorization': `Bearer ${localStorage.getItem('rebooted_token')}`
                                            },
                                            body: JSON.stringify({ password: passwords.new })
                                        });
                                        const data = await res.json();
                                        if (data.success) {
                                            setMustChangePassword(false);
                                            setShowPasswordChange(false);

                                            // Update LocalStorage user to stop prompting
                                            const updatedUser = { ...user, mustChangePassword: false };
                                            localStorage.setItem('rebooted_user', JSON.stringify(updatedUser));

                                            // Update Parent State in App.jsx
                                            if (onUpdateUser) {
                                                // We are just updating the local user object state here for the parent, 
                                                // not calling the API again since we just did.
                                                // Ideally App.jsx should handle this, but for now we manually sync.
                                                // Actually, onUpdateUser in App.jsx calls the API. 
                                                // We should probably just trigger a state update if possible, 
                                                // OR simpler: we rely on the fact we just updated the API above.
                                                // But App.jsx 'currentUser' is stale.
                                                // We can't easily call onUpdateUser without triggering another API call.
                                                // Let's reload the page to be safe, or just let the localStorage handle the next load.
                                                // BETTER: We can mock the update or we can just trust the reload. 
                                                // User says "keeps popping up now that session persistence is a thing". 
                                                // Meaning on Refresh it pops up. My fix in App.jsx handles the refresh.
                                                // This block handles the "Right Now" state.
                                                // So I will just alert.
                                            }

                                            alert("Password updated successfully!");
                                            // Force reload to sync everything cleanly if needed, or just let state settle.
                                            window.location.reload();
                                        } else {
                                            setPassError('Failed to save password. Try again.');
                                        }
                                    } catch (err) {
                                        setPassError('Server offline. Password not saved.');
                                    }
                                }
                            }}>
                                <div style={{ marginBottom: '1.25rem' }}>
                                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', fontSize: '0.9rem' }}>New Password</label>
                                    <input
                                        type="password"
                                        className="input-tracking"
                                        placeholder="Enter new password"
                                        style={{ maxWidth: '100%' }}
                                        value={passwords.new}
                                        onChange={(e) => setPasswords({ ...passwords, new: e.target.value })}
                                        required
                                    />
                                </div>
                                <div style={{ marginBottom: '1.25rem' }}>
                                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', fontSize: '0.9rem' }}>Confirm Password</label>
                                    <input
                                        type="password"
                                        className="input-tracking"
                                        placeholder="Confirm new password"
                                        style={{ maxWidth: '100%' }}
                                        value={passwords.confirm}
                                        onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
                                        required
                                    />
                                </div>
                                {passError && <p style={{ color: '#ef4444', fontSize: '0.8rem', marginBottom: '1rem', fontWeight: '600' }}>{passError}</p>}
                                <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '1rem' }}>
                                    {mustChangePassword ? 'Update & Access Dashboard' : 'Update Password'}
                                </button>
                                {!mustChangePassword && (
                                    <button
                                        type="button"
                                        className="btn glass"
                                        style={{ width: '100%', marginTop: '0.5rem', borderColor: 'transparent' }}
                                        onClick={() => setShowPasswordChange(false)}
                                    >
                                        Cancel
                                    </button>
                                )}
                            </form>
                        </div>
                    </div>
                )
            }
        </div >
    );
};

export default AdminDashboard;
