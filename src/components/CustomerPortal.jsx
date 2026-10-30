import { shortReference } from '../../shared/references';
import { checkedFetch } from '../lib/api';
import React, { useState, useEffect, useRef } from 'react';
import logo from './logo.png';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

const CustomerPortal = ({ onBack }) => {
    // ── Auth state ──────────────────────────────────────────
    const [authScreen, setAuthScreen] = useState('login');
    const [customer, setCustomer] = useState(null);
    const [token, setToken] = useState(null);
    const [loginForm, setLoginForm] = useState({ email: '', password: '' });
    const [registerForm, setRegisterForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
    const [authError, setAuthError] = useState('');
    const [authLoading, setAuthLoading] = useState(false);

    // ── Portal state ────────────────────────────────────────
    const [activeTab, setActiveTab] = useState('overview');
    const [jobs, setJobs] = useState([]);
    const [requests, setRequests] = useState([]);
    const [selectedJobId, setSelectedJobId] = useState(null);
    const [replyText, setReplyText] = useState('');
    const [replySending, setReplySending] = useState(false);
    const [portalLoading, setPortalLoading] = useState(false);

    // ── Book form ───────────────────────────────────────────
    const [bookForm, setBookForm] = useState({ device: '', issue: '', priority: 'Normal', phone: '' });
    const [bookLoading, setBookLoading] = useState(false);
    const bookingReference = useRef(shortReference('REQ'));
    const [bookError, setBookError] = useState('');
    const [bookSuccess, setBookSuccess] = useState(null);

    // ── Quote form ──────────────────────────────────────────
    const [quoteForm, setQuoteForm] = useState({ deviceType: '', message: '' });
    const [quoteLoading, setQuoteLoading] = useState(false);
    const [quoteSuccess, setQuoteSuccess] = useState(false);

    // ── Account ─────────────────────────────────────────────
    const [accountForm, setAccountForm] = useState({ name: '', phone: '' });
    const [passwordForm, setPasswordForm] = useState({ current: '', next: '', confirm: '' });
    const [accountMsg, setAccountMsg] = useState({ text: '', type: 'success' });
    const [accountLoading, setAccountLoading] = useState(false);

    const messagesEndRef = useRef(null);

    // ── Restore session on mount ────────────────────────────
    useEffect(() => {
        const savedToken = localStorage.getItem('rebooted_customer_token');
        const savedUser = localStorage.getItem('rebooted_customer_user');
        if (savedToken && savedUser) {
            try {
                setToken(savedToken);
                setCustomer(JSON.parse(savedUser));
            } catch {
                localStorage.removeItem('rebooted_customer_token');
                localStorage.removeItem('rebooted_customer_user');
            }
        }
    }, []);

    // ── Fetch portal data once authenticated ────────────────
    useEffect(() => {
        if (customer && token) {
            fetchPortalData();
            setAccountForm({ name: customer.name, phone: customer.phone || '' });
        }
    }, [customer, token]);

    // ── Scroll messages to bottom ───────────────────────────
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [selectedJobId, jobs]);

    const fetchPortalData = async () => {
        setPortalLoading(true);
        try {
            const [jobsRes, reqsRes] = await Promise.all([
                fetch(`${API_BASE}/customer/jobs`, { headers: { Authorization: `Bearer ${token}` } }),
                fetch(`${API_BASE}/customer/requests`, { headers: { Authorization: `Bearer ${token}` } }),
            ]);
            if (jobsRes.ok) setJobs(await jobsRes.json());
            if (reqsRes.ok) setRequests(await reqsRes.json());
        } catch (e) {
            console.error(e);
        } finally {
            setPortalLoading(false);
        }
    };

    const persistAuth = (data) => {
        setToken(data.token);
        setCustomer(data.customer);
        localStorage.setItem('rebooted_customer_token', data.token);
        localStorage.setItem('rebooted_customer_user', JSON.stringify(data.customer));
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        setAuthError('');
        setAuthLoading(true);
        try {
            const res = await fetch(`${API_BASE}/customer/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: loginForm.email.trim(), password: loginForm.password }),
            });
            const data = await res.json();
            if (!res.ok) return setAuthError(data.message || 'Login failed');
            persistAuth(data);
        } catch {
            setAuthError('Network error. Please try again.');
        } finally {
            setAuthLoading(false);
        }
    };

    const handleRegister = async (e) => {
        e.preventDefault();
        setAuthError('');
        if (registerForm.password !== registerForm.confirm) return setAuthError('Passwords do not match');
        if (registerForm.password.length < 8) return setAuthError('Password must be at least 8 characters');
        setAuthLoading(true);
        try {
            const res = await fetch(`${API_BASE}/customer/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: registerForm.name.trim(),
                    email: registerForm.email.trim(),
                    phone: registerForm.phone.trim(),
                    password: registerForm.password,
                }),
            });
            const data = await res.json();
            if (!res.ok) return setAuthError(data.message || 'Registration failed');
            persistAuth(data);
        } catch {
            setAuthError('Network error. Please try again.');
        } finally {
            setAuthLoading(false);
        }
    };

    const handleLogout = () => {
        setCustomer(null);
        setToken(null);
        setJobs([]);
        setRequests([]);
        setSelectedJobId(null);
        localStorage.removeItem('rebooted_customer_token');
        localStorage.removeItem('rebooted_customer_user');
    };

    const handleSendReply = async (jobId) => {
        if (!replyText.trim()) return;
        setReplySending(true);
        try {
            const res = await fetch(`${API_BASE}/customer/jobs/${jobId}/reply`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ message: replyText.trim() }),
            });
            if (res.ok) {
                const updated = await res.json();
                setJobs(prev => prev.map(j => j.id === jobId ? updated : j));
                setReplyText('');
            }
        } finally {
            setReplySending(false);
        }
    };

    const handleBook = async (e) => {
        e.preventDefault();
        if (bookLoading) return;
        setBookLoading(true);
        setBookError('');
        try {
            const id = bookingReference.current;
            const res = await checkedFetch(`${API_BASE}/customer/bookings`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                    id,
                    customer: customer.name,
                    email: customer.email,
                    phone: bookForm.phone || customer.phone,
                    device: bookForm.device,
                    issue: bookForm.issue,
                    priority: bookForm.priority,
                    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                }),
            });
            if (res.ok) {
                const saved = await res.json();
                setBookSuccess(saved.id);
                bookingReference.current = shortReference('REQ');
                setRequests(prev => [saved, ...prev]);
                setBookForm({ device: '', issue: '', priority: 'Normal', phone: '' });
            }
        } catch (err) { setBookError(err.message); } finally {
            setBookLoading(false);
        }
    };

    const handleQuote = async (e) => {
        e.preventDefault();
        setQuoteLoading(true);
        try {
            const res = await fetch(`${API_BASE}/customer/quote`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                    name: customer.name,
                    phone: customer.phone,
                    deviceType: quoteForm.deviceType,
                    message: quoteForm.message,
                }),
            });
            if (res.ok) {
                setQuoteSuccess(true);
                setQuoteForm({ deviceType: '', message: '' });
            }
        } finally {
            setQuoteLoading(false);
        }
    };

    const handleUpdateProfile = async (e) => {
        e.preventDefault();
        setAccountLoading(true);
        try {
            const res = await fetch(`${API_BASE}/customer/me`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ name: accountForm.name, phone: accountForm.phone }),
            });
            if (res.ok) {
                const updated = await res.json();
                setCustomer(updated);
                localStorage.setItem('rebooted_customer_user', JSON.stringify(updated));
                setAccountMsg({ text: 'Profile updated!', type: 'success' });
            } else {
                const d = await res.json();
                setAccountMsg({ text: d.message || 'Update failed', type: 'error' });
            }
        } finally {
            setAccountLoading(false);
            setTimeout(() => setAccountMsg({ text: '', type: 'success' }), 3000);
        }
    };

    const handleChangePassword = async (e) => {
        e.preventDefault();
        if (passwordForm.next !== passwordForm.confirm)
            return setAccountMsg({ text: 'Passwords do not match', type: 'error' });
        if (passwordForm.next.length < 8)
            return setAccountMsg({ text: 'Password must be at least 8 characters', type: 'error' });
        setAccountLoading(true);
        try {
            const res = await fetch(`${API_BASE}/customer/me/password`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ currentPassword: passwordForm.current, newPassword: passwordForm.next }),
            });
            const data = await res.json();
            if (res.ok) {
                setPasswordForm({ current: '', next: '', confirm: '' });
                setAccountMsg({ text: 'Password changed successfully!', type: 'success' });
            } else {
                setAccountMsg({ text: data.message || 'Failed to change password', type: 'error' });
            }
        } finally {
            setAccountLoading(false);
            setTimeout(() => setAccountMsg({ text: '', type: 'success' }), 3000);
        }
    };

    const getStatusColor = (status) => {
        const map = {
            'In Queue': '#f97316', 'Diagnosing': '#3b82f6', 'In Progress': '#8b5cf6',
            'Waiting for Parts': '#eab308', 'Fixed': '#22c55e', 'Collected': '#6b7280',
            'Pending Approval': '#f97316',
        };
        return map[status] || '#f97316';
    };

    const inputStyle = {
        width: '100%', maxWidth: '100%', padding: '0.75rem 1rem', boxSizing: 'border-box',
        borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg-subtle)',
        color: 'var(--text-main)', fontSize: '0.9rem', outline: 'none', fontFamily: 'inherit',
    };

    const labelStyle = { display: 'block', fontSize: '0.8rem', fontWeight: '600', marginBottom: '0.4rem', color: 'var(--text-muted)' };

    // ════════════════════════════════════════════════════════
    // AUTH SCREEN (not logged in)
    // ════════════════════════════════════════════════════════
    if (!customer) {
        return (
            <div className="live-gradient-bg" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '1rem', position: 'relative' }}>
                <button
                    onClick={onBack}
                    style={{ position: 'absolute', top: '1.5rem', left: '1.5rem', background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.25)', color: 'white', padding: '0.5rem 1.1rem', borderRadius: '8px', cursor: 'pointer', backdropFilter: 'blur(10px)', fontSize: '0.82rem', fontWeight: '600' }}
                >
                    ← Back
                </button>

                <div className="glass" style={{ width: '100%', maxWidth: '430px', padding: '2.5rem', borderRadius: '20px' }}>
                    <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                        <img src={logo} alt="Rebooted Tech" style={{ width: 90, display: 'block', margin: '0 auto 1rem' }} />
                        <h2 style={{ margin: 0, fontWeight: '800', fontSize: '1.4rem' }}>Customer Portal</h2>
                        <p style={{ margin: '0.4rem 0 0', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Track repairs, send messages & manage your account</p>
                    </div>

                    {/* Auth tabs */}
                    <div style={{ display: 'flex', background: 'var(--bg-subtle)', borderRadius: '10px', padding: '4px', marginBottom: '1.75rem' }}>
                        {[['login', 'Sign In'], ['register', 'Create Account']].map(([screen, label]) => (
                            <button
                                key={screen}
                                onClick={() => { setAuthScreen(screen); setAuthError(''); }}
                                style={{ flex: 1, padding: '0.55rem', borderRadius: '8px', border: 'none', fontWeight: '600', fontSize: '0.875rem', cursor: 'pointer', background: authScreen === screen ? 'white' : 'transparent', color: authScreen === screen ? 'var(--text-main)' : 'var(--text-muted)', boxShadow: authScreen === screen ? '0 1px 4px rgba(0,0,0,0.1)' : 'none', transition: 'all 0.2s' }}
                            >{label}</button>
                        ))}
                    </div>

                    {authError && (
                        <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', borderRadius: '8px', padding: '0.75rem 1rem', marginBottom: '1rem', fontSize: '0.875rem' }}>
                            {authError}
                        </div>
                    )}

                    {authScreen === 'login' ? (
                        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            <div>
                                <label style={labelStyle}>Email Address</label>
                                <input type="email" required value={loginForm.email} onChange={e => setLoginForm(p => ({ ...p, email: e.target.value }))} placeholder="you@example.com" style={inputStyle} />
                            </div>
                            <div>
                                <label style={labelStyle}>Password</label>
                                <input type="password" required value={loginForm.password} onChange={e => setLoginForm(p => ({ ...p, password: e.target.value }))} placeholder="••••••••" style={inputStyle} />
                            </div>
                            <button type="submit" disabled={authLoading} className="btn" style={{ background: 'var(--primary)', color: 'white', padding: '0.8rem', fontSize: '1rem', fontWeight: '700', borderRadius: '10px', marginTop: '0.5rem', opacity: authLoading ? 0.7 : 1 }}>
                                {authLoading ? 'Signing in…' : 'Sign In'}
                            </button>
                        </form>
                    ) : (
                        <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            <div>
                                <label style={labelStyle}>Full Name</label>
                                <input type="text" required value={registerForm.name} onChange={e => setRegisterForm(p => ({ ...p, name: e.target.value }))} placeholder="Jane Smith" style={inputStyle} />
                            </div>
                            <div>
                                <label style={labelStyle}>Email Address</label>
                                <input type="email" required value={registerForm.email} onChange={e => setRegisterForm(p => ({ ...p, email: e.target.value }))} placeholder="you@example.com" style={inputStyle} />
                            </div>
                            <div>
                                <label style={labelStyle}>Phone <span style={{ fontWeight: 400 }}>(optional)</span></label>
                                <input type="tel" value={registerForm.phone} onChange={e => setRegisterForm(p => ({ ...p, phone: e.target.value }))} placeholder="+44 7700 900000" style={inputStyle} />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label style={labelStyle}>Password</label>
                                    <input type="password" required value={registerForm.password} onChange={e => setRegisterForm(p => ({ ...p, password: e.target.value }))} placeholder="Min. 8 chars" style={inputStyle} />
                                </div>
                                <div>
                                    <label style={labelStyle}>Confirm</label>
                                    <input type="password" required value={registerForm.confirm} onChange={e => setRegisterForm(p => ({ ...p, confirm: e.target.value }))} placeholder="Repeat" style={inputStyle} />
                                </div>
                            </div>
                            <button type="submit" disabled={authLoading} className="btn" style={{ background: 'var(--primary)', color: 'white', padding: '0.8rem', fontSize: '1rem', fontWeight: '700', borderRadius: '10px', marginTop: '0.5rem', opacity: authLoading ? 0.7 : 1 }}>
                                {authLoading ? 'Creating account…' : 'Create Account'}
                            </button>
                        </form>
                    )}
                </div>
            </div>
        );
    }

    // ════════════════════════════════════════════════════════
    // PORTAL (authenticated)
    // ════════════════════════════════════════════════════════
    const selectedJob = selectedJobId ? jobs.find(j => j.id === selectedJobId) : null;
    const activeJobs  = jobs.filter(j => j.status !== 'Collected');
    const completedJobs = jobs.filter(j => j.status === 'Collected');

    const tabs = [
        { id: 'overview', label: '🏠 Overview' },
        { id: 'jobs',     label: `🔧 My Repairs${jobs.length + requests.length > 0 ? ` (${jobs.length + requests.length})` : ''}` },
        { id: 'book',     label: '📋 Book a Repair' },
        { id: 'quote',    label: '💬 Get a Quote' },
        { id: 'account',  label: '👤 My Account' },
    ];

    const switchTab = (id) => {
        setActiveTab(id);
        setSelectedJobId(null);
        setBookSuccess(null);
        setQuoteSuccess(false);
    };

    return (
        <div style={{ minHeight: '100vh', background: 'var(--bg-subtle)' }}>
            {/* ── Top nav ── */}
            <div style={{ background: 'white', borderBottom: '1px solid var(--border)', padding: '0 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', height: 58, position: 'sticky', top: 0, zIndex: 100, boxShadow: '0 1px 8px rgba(0,0,0,0.06)' }}>
                <img src={logo} alt="Rebooted Tech" style={{ height: 30 }} />
                <div style={{ flex: 1 }} />
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: '500' }}>👋 {customer.name.split(' ')[0]}</span>
                <button onClick={handleLogout} style={{ background: 'none', border: '1px solid var(--border)', color: 'var(--text-muted)', padding: '0.3rem 0.8rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.78rem', fontWeight: '600' }}>Sign Out</button>
                <button onClick={onBack} style={{ background: 'none', border: '1px solid var(--border)', color: 'var(--text-muted)', padding: '0.3rem 0.8rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.78rem', fontWeight: '600' }}>← Home</button>
            </div>

            <div style={{ maxWidth: 1100, margin: '0 auto', padding: '1.5rem 1rem 4rem' }}>
                {/* ── Tab nav ── */}
                <div style={{ display: 'flex', gap: '0.25rem', marginBottom: '1.5rem', background: 'white', borderRadius: '12px', padding: '4px', border: '1px solid var(--border)', flexWrap: 'wrap' }}>
                    {tabs.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => switchTab(tab.id)}
                            style={{ flex: '1 1 auto', padding: '0.6rem 0.85rem', borderRadius: '9px', border: 'none', fontWeight: '600', fontSize: '0.82rem', cursor: 'pointer', background: activeTab === tab.id ? 'var(--primary)' : 'transparent', color: activeTab === tab.id ? 'white' : 'var(--text-muted)', transition: 'all 0.2s', whiteSpace: 'nowrap' }}
                        >{tab.label}</button>
                    ))}
                </div>

                {/* ══════════════ OVERVIEW ══════════════ */}
                {activeTab === 'overview' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                        {/* Welcome banner */}
                        <div style={{ background: 'linear-gradient(135deg, var(--primary) 0%, #cc5500 100%)', borderRadius: '16px', padding: '1.75rem 2rem', color: 'white' }}>
                            <h2 style={{ margin: 0, fontWeight: '800', fontSize: '1.5rem' }}>Welcome back, {customer.name.split(' ')[0]}! 👋</h2>
                            <p style={{ margin: '0.4rem 0 0', opacity: 0.85, fontSize: '0.95rem' }}>Here's your repair overview with Rebooted Tech.</p>
                        </div>

                        {/* Stats */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '1rem' }}>
                            {[
                                { label: 'Active Repairs', value: activeJobs.length, color: '#f97316', icon: '🔧' },
                                { label: 'Completed', value: completedJobs.length, color: '#22c55e', icon: '✅' },
                                { label: 'Pending Requests', value: requests.length, color: '#8b5cf6', icon: '⏳' },
                                { label: 'Total Jobs', value: jobs.length + requests.length, color: 'var(--primary)', icon: '📊' },
                            ].map((s, i) => (
                                <div key={i} className="glass" style={{ padding: '1.25rem', borderRadius: '12px', textAlign: 'center' }}>
                                    <div style={{ fontSize: '1.6rem', marginBottom: '0.35rem' }}>{s.icon}</div>
                                    <div style={{ fontSize: '1.9rem', fontWeight: '800', color: s.color, lineHeight: 1 }}>{s.value}</div>
                                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: '600', marginTop: '0.3rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{s.label}</div>
                                </div>
                            ))}
                        </div>

                        {/* Active jobs */}
                        {activeJobs.length > 0 && (
                            <div className="glass" style={{ borderRadius: '16px', padding: '1.5rem' }}>
                                <h3 style={{ margin: '0 0 1rem', fontWeight: '700' }}>Active Repairs</h3>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                                    {activeJobs.map((job, i) => (
                                        <div
                                            key={i}
                                            onClick={() => { switchTab('jobs'); setSelectedJobId(job.id); }}
                                            style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.9rem 1rem', borderRadius: '10px', background: 'var(--bg-subtle)', cursor: 'pointer', border: '1px solid var(--border)', transition: 'all 0.15s' }}
                                        >
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{ fontWeight: '700', fontSize: '0.95rem' }}>{job.device}</div>
                                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>{job.id}{job.issue ? ` • ${job.issue}` : ''}</div>
                                            </div>
                                            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexShrink: 0 }}>
                                                {(job.notifications || []).length > 0 && (
                                                    <span style={{ background: 'rgba(59,130,246,0.1)', color: '#3b82f6', borderRadius: '20px', padding: '2px 8px', fontSize: '0.7rem', fontWeight: '700' }}>💬 {(job.notifications || []).length}</span>
                                                )}
                                                <span style={{ padding: '4px 10px', borderRadius: '100px', fontWeight: '700', fontSize: '0.75rem', background: `${getStatusColor(job.status)}20`, color: getStatusColor(job.status) }}>{job.status}</span>
                                                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>→</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Pending booking requests */}
                        {requests.length > 0 && (
                            <div className="glass" style={{ borderRadius: '16px', padding: '1.5rem' }}>
                                <h3 style={{ margin: '0 0 1rem', fontWeight: '700' }}>Booking Requests</h3>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                                    {requests.map((req, i) => (
                                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.9rem 1rem', borderRadius: '10px', background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{ fontWeight: '700' }}>{req.device}</div>
                                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>Ref: {req.id}</div>
                                                {req.alternative && <p>Suggested alternative: {req.alternative}. Please contact us or submit a new booking request. This time is not confirmed.</p>}
                                            </div>
                                            <span style={{ padding: '4px 10px', borderRadius: '100px', fontWeight: '700', fontSize: '0.75rem', background: 'rgba(249,115,22,0.1)', color: '#f97316', flexShrink: 0 }}>{req.status === 'Declined' ? 'Declined' : 'Pending validation'}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Empty state */}
                        {jobs.length === 0 && requests.length === 0 && !portalLoading && (
                            <div className="glass" style={{ borderRadius: '16px', padding: '3rem', textAlign: 'center' }}>
                                <div style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>🔧</div>
                                <h3 style={{ margin: '0 0 0.5rem', fontWeight: '700' }}>No repairs yet</h3>
                                <p style={{ color: 'var(--text-muted)', margin: '0 0 1.5rem', fontSize: '0.9rem' }}>Book your first repair or get a quote — it only takes a minute.</p>
                                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                                    <button onClick={() => switchTab('book')} className="btn" style={{ background: 'var(--primary)', color: 'white' }}>Book a Repair</button>
                                    <button onClick={() => switchTab('quote')} className="btn glass">Get a Quote</button>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* ══════════════ MY REPAIRS ══════════════ */}
                {activeTab === 'jobs' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        {selectedJob ? (
                            /* ── Job detail ── */
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                <button onClick={() => setSelectedJobId(null)} style={{ alignSelf: 'flex-start', background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-muted)', padding: '0.4rem 0.9rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: '600' }}>← Back to Repairs</button>

                                {/* Job header */}
                                <div className="glass" style={{ borderRadius: '16px', padding: '1.5rem' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
                                        <div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.4rem' }}>
                                                <h2 style={{ margin: 0, fontWeight: '800' }}>{selectedJob.device}</h2>
                                                <span style={{ fontSize: '0.75rem', padding: '3px 10px', borderRadius: '100px', border: '1px solid var(--border)', fontWeight: '600', color: 'var(--text-muted)' }}>#{selectedJob.id}</span>
                                            </div>
                                            {selectedJob.issue && <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>🔧 {selectedJob.issue}</p>}
                                        </div>
                                        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
                                            {selectedJob.price > 0 && (
                                                <div style={{ textAlign: 'right' }}>
                                                    <div style={{ fontWeight: '800', fontSize: '1.5rem', color: 'var(--primary)' }}>£{selectedJob.price}</div>
                                                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: '600', textTransform: 'uppercase' }}>Repair Cost</div>
                                                </div>
                                            )}
                                            <span style={{ padding: '6px 14px', borderRadius: '100px', fontWeight: '700', fontSize: '0.85rem', background: `${getStatusColor(selectedJob.status)}20`, color: getStatusColor(selectedJob.status) }}>{selectedJob.status}</span>
                                        </div>
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '0.75rem', marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
                                        {[
                                            { label: 'Technician', value: selectedJob.technician || 'Not Assigned' },
                                            { label: 'Priority', value: selectedJob.priority || 'Normal' },
                                            { label: 'Last Update', value: selectedJob.lastUpdate || '—' },
                                        ].map((s, i) => (
                                            <div key={i}>
                                                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{s.label}</div>
                                                <div style={{ fontWeight: '700', fontSize: '0.9rem', marginTop: '0.2rem' }}>{s.value}</div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Message thread */}
                                <div className="glass" style={{ borderRadius: '16px', overflow: 'hidden' }}>
                                    <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid var(--border)', fontWeight: '700' }}>💬 Messages with Rebooted Tech</div>
                                    <div style={{ minHeight: '200px', maxHeight: '400px', overflowY: 'auto', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                        {(selectedJob.notifications || []).length === 0 ? (
                                            <div style={{ textAlign: 'center', opacity: 0.4, padding: '2rem' }}>
                                                <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>💬</div>
                                                <p style={{ margin: 0 }}>No messages yet. We'll keep you updated here!</p>
                                            </div>
                                        ) : (
                                            (selectedJob.notifications || []).map((msg, i) => {
                                                const isCustomer = msg.type === 'CUSTOMER_REPLY';
                                                return (
                                                    <div key={i} style={{ alignSelf: isCustomer ? 'flex-end' : 'flex-start', maxWidth: '75%', display: 'flex', flexDirection: 'column', alignItems: isCustomer ? 'flex-end' : 'flex-start' }}>
                                                        <div style={{ padding: '0.85rem 1rem', borderRadius: isCustomer ? '12px 12px 0 12px' : '12px 12px 12px 0', fontSize: '0.9rem', background: isCustomer ? 'var(--primary)' : 'white', color: isCustomer ? 'white' : 'var(--text-main)', boxShadow: '0 2px 6px rgba(0,0,0,0.06)', border: isCustomer ? 'none' : '1px solid var(--border)' }}>
                                                            {msg.text}
                                                        </div>
                                                        <div style={{ fontSize: '0.68rem', marginTop: '4px', opacity: 0.5 }}>
                                                            {isCustomer ? 'You' : 'Rebooted Tech'} · {msg.timestamp}
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        )}
                                        <div ref={messagesEndRef} />
                                    </div>

                                    {/* Reply input */}
                                    {selectedJob.status !== 'Collected' && (
                                        <div style={{ padding: '1rem 1.25rem', borderTop: '1px solid var(--border)', background: 'var(--bg-subtle)', display: 'flex', gap: '0.75rem', alignItems: 'flex-end' }}>
                                            <textarea
                                                value={replyText}
                                                onChange={e => setReplyText(e.target.value)}
                                                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendReply(selectedJob.id); } }}
                                                placeholder="Type a message… (Enter to send)"
                                                rows={2}
                                                style={{ flex: 1, padding: '0.75rem', borderRadius: '10px', border: '1px solid var(--border)', background: 'white', color: 'var(--text-main)', fontSize: '0.9rem', resize: 'none', fontFamily: 'inherit', outline: 'none' }}
                                            />
                                            <button
                                                onClick={() => handleSendReply(selectedJob.id)}
                                                disabled={replySending || !replyText.trim()}
                                                className="btn"
                                                style={{ background: 'var(--primary)', color: 'white', padding: '0.75rem 1.25rem', opacity: (!replyText.trim() || replySending) ? 0.4 : 1, flexShrink: 0 }}
                                            >
                                                {replySending ? '…' : '➤'}
                                            </button>
                                        </div>
                                    )}
                                </div>

                                {/* Repair photos */}
                                {(selectedJob.gallery || []).length > 0 && (
                                    <div className="glass" style={{ borderRadius: '16px', padding: '1.5rem' }}>
                                        <h3 style={{ margin: '0 0 1rem', fontWeight: '700', fontSize: '0.95rem' }}>📷 Repair Photos</h3>
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: '0.5rem' }}>
                                            {selectedJob.gallery.map((img, i) => (
                                                <a key={i} href={img} target="_blank" rel="noreferrer">
                                                    <img src={img} alt={`Photo ${i + 1}`} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: '8px', border: '1px solid var(--border)' }} />
                                                </a>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        ) : (
                            /* ── Repairs list ── */
                            <>
                                {portalLoading ? (
                                    <div style={{ textAlign: 'center', padding: '3rem', opacity: 0.5 }}>Loading…</div>
                                ) : jobs.length === 0 && requests.length === 0 ? (
                                    <div className="glass" style={{ borderRadius: '16px', padding: '3rem', textAlign: 'center' }}>
                                        <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🔧</div>
                                        <h3 style={{ margin: '0 0 0.5rem' }}>No repairs on file</h3>
                                        <p style={{ color: 'var(--text-muted)', margin: '0 0 1.5rem' }}>Book your first repair to get started.</p>
                                        <button onClick={() => switchTab('book')} className="btn" style={{ background: 'var(--primary)', color: 'white' }}>Book a Repair</button>
                                    </div>
                                ) : (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                        {jobs.length > 0 && (
                                            <>
                                                <p style={{ margin: 0, fontSize: '0.75rem', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Repairs ({jobs.length})</p>
                                                {jobs.map((job, i) => (
                                                    <div
                                                        key={i}
                                                        onClick={() => setSelectedJobId(job.id)}
                                                        className="glass"
                                                        style={{ borderRadius: '12px', padding: '1rem 1.25rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '1rem', border: '1px solid var(--border)', transition: 'all 0.15s' }}
                                                    >
                                                        <div style={{ flex: 1, minWidth: 0 }}>
                                                            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                                                                <span style={{ fontWeight: '700' }}>{job.device}</span>
                                                                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>#{job.id}</span>
                                                            </div>
                                                            {job.issue && <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>{job.issue}</div>}
                                                        </div>
                                                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexShrink: 0 }}>
                                                            {(job.notifications || []).length > 0 && (
                                                                <span style={{ background: 'rgba(59,130,246,0.1)', color: '#3b82f6', borderRadius: '100px', padding: '2px 8px', fontSize: '0.7rem', fontWeight: '700' }}>💬 {(job.notifications || []).length}</span>
                                                            )}
                                                            {job.price > 0 && <span style={{ fontWeight: '700', color: 'var(--primary)', fontSize: '0.9rem' }}>£{job.price}</span>}
                                                            <span style={{ padding: '4px 10px', borderRadius: '100px', fontWeight: '700', fontSize: '0.75rem', background: `${getStatusColor(job.status)}20`, color: getStatusColor(job.status) }}>{job.status}</span>
                                                            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>→</span>
                                                        </div>
                                                    </div>
                                                ))}
                                            </>
                                        )}

                                        {requests.length > 0 && (
                                            <>
                                                <p style={{ margin: `${jobs.length > 0 ? '0.75rem' : 0} 0 0`, fontSize: '0.75rem', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Booking Requests ({requests.length})</p>
                                                {requests.map((req, i) => (
                                                    <div key={i} className="glass" style={{ borderRadius: '12px', padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '1rem', border: '1px solid var(--border)' }}>
                                                        <div style={{ flex: 1, minWidth: 0 }}>
                                                            <div style={{ fontWeight: '700' }}>{req.device}</div>
                                                            {req.issue && <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>{req.issue}</div>}
                                                        </div>
                                                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexShrink: 0 }}>
                                                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Ref: {req.id}</span>
                                                            <span style={{ padding: '4px 10px', borderRadius: '100px', fontWeight: '700', fontSize: '0.75rem', background: 'rgba(249,115,22,0.1)', color: '#f97316' }}>{req.status === 'Declined' ? 'Declined' : 'Pending validation'}</span>
                                                        </div>
                                                    </div>
                                                ))}
                                            </>
                                        )}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                )}

                {/* ══════════════ BOOK A REPAIR ══════════════ */}
                {activeTab === 'book' && (
                    <div className="glass" style={{ borderRadius: '16px', padding: '2rem', maxWidth: 600 }}>
                        {bookSuccess ? (
                            <div style={{ textAlign: 'center', padding: '2rem 0' }}>
                                <div style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>🎉</div>
                                <h2 style={{ margin: '0 0 0.5rem', fontWeight: '800', color: '#22c55e' }}>Booking Request Sent!</h2>
                                <p style={{ color: 'var(--text-muted)', marginBottom: '0.5rem' }}>Your reference number is:</p>
                                <div style={{ fontSize: '1.75rem', fontWeight: '900', color: 'var(--primary)', letterSpacing: '0.08em', marginBottom: '1.5rem' }}>{bookSuccess}</div>
                                <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '1.5rem' }}>We'll review your request and confirm shortly. Track it in My Repairs.</p>
                                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                                    <button onClick={() => { setBookSuccess(null); switchTab('jobs'); }} className="btn" style={{ background: 'var(--primary)', color: 'white' }}>View My Repairs</button>
                                    <button onClick={() => setBookSuccess(null)} className="btn glass">Book Another</button>
                                </div>
                            </div>
                        ) : (
                            <>
                                <h2 style={{ margin: '0 0 0.4rem', fontWeight: '800' }}>Book a Repair</h2>
                                <p style={{ color: 'var(--text-muted)', margin: '0 0 1.75rem', fontSize: '0.9rem' }}>Fill in the details and we'll confirm your booking shortly.</p>
                                {bookError && <p role="alert" style={{ color: '#b91c1c', padding: '1rem' }}>{bookError}</p>}
                            <form onSubmit={handleBook} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                    <div>
                                        <label style={labelStyle}>Device *</label>
                                        <input type="text" required value={bookForm.device} onChange={e => setBookForm(p => ({ ...p, device: e.target.value }))} placeholder="e.g. iPhone 14 Pro, Samsung Galaxy S24" style={inputStyle} />
                                    </div>
                                    <div>
                                        <label style={labelStyle}>Issue Description *</label>
                                        <textarea required value={bookForm.issue} onChange={e => setBookForm(p => ({ ...p, issue: e.target.value }))} placeholder="Describe the problem with your device…" rows={4} style={{ ...inputStyle, resize: 'vertical' }} />
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                        <div>
                                            <label style={labelStyle}>Priority</label>
                                            <select value={bookForm.priority} onChange={e => setBookForm(p => ({ ...p, priority: e.target.value }))} style={inputStyle}>
                                                <option>Normal</option>
                                                <option>Urgent</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label style={labelStyle}>Contact Phone</label>
                                            <input type="tel" value={bookForm.phone} onChange={e => setBookForm(p => ({ ...p, phone: e.target.value }))} placeholder={customer.phone || '+44 7700 900000'} style={inputStyle} />
                                        </div>
                                    </div>
                                    <button type="submit" disabled={bookLoading} className="btn" style={{ background: 'var(--primary)', color: 'white', padding: '0.9rem', fontSize: '1rem', fontWeight: '700', borderRadius: '10px', opacity: bookLoading ? 0.7 : 1 }}>
                                        {bookLoading ? 'Submitting…' : '📋 Submit Booking Request'}
                                    </button>
                                </form>
                            </>
                        )}
                    </div>
                )}

                {/* ══════════════ GET A QUOTE ══════════════ */}
                {activeTab === 'quote' && (
                    <div className="glass" style={{ borderRadius: '16px', padding: '2rem', maxWidth: 600 }}>
                        {quoteSuccess ? (
                            <div style={{ textAlign: 'center', padding: '2rem 0' }}>
                                <div style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>✅</div>
                                <h2 style={{ margin: '0 0 0.5rem', fontWeight: '800', color: '#22c55e' }}>Quote Request Sent!</h2>
                                <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>We'll review and get back to you with a competitive quote as soon as possible.</p>
                                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                                    <button onClick={() => setQuoteSuccess(false)} className="btn glass">Request Another</button>
                                    <button onClick={() => switchTab('overview')} className="btn" style={{ background: 'var(--primary)', color: 'white' }}>Back to Overview</button>
                                </div>
                            </div>
                        ) : (
                            <>
                                <h2 style={{ margin: '0 0 0.4rem', fontWeight: '800' }}>Get a Free Quote</h2>
                                <p style={{ color: 'var(--text-muted)', margin: '0 0 1.75rem', fontSize: '0.9rem' }}>Tell us about your device and issue and we'll get back to you with a price.</p>
                                <form onSubmit={handleQuote} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                    <div>
                                        <label style={labelStyle}>Device Type *</label>
                                        <input type="text" required value={quoteForm.deviceType} onChange={e => setQuoteForm(p => ({ ...p, deviceType: e.target.value }))} placeholder="e.g. iPhone 14, MacBook Pro, PS5" style={inputStyle} />
                                    </div>
                                    <div>
                                        <label style={labelStyle}>Describe the Issue *</label>
                                        <textarea required value={quoteForm.message} onChange={e => setQuoteForm(p => ({ ...p, message: e.target.value }))} placeholder="What's wrong? The more detail the better…" rows={5} style={{ ...inputStyle, resize: 'vertical' }} />
                                    </div>
                                    <button type="submit" disabled={quoteLoading} className="btn" style={{ background: 'var(--primary)', color: 'white', padding: '0.9rem', fontSize: '1rem', fontWeight: '700', borderRadius: '10px', opacity: quoteLoading ? 0.7 : 1 }}>
                                        {quoteLoading ? 'Sending…' : '💬 Request a Quote'}
                                    </button>
                                </form>
                            </>
                        )}
                    </div>
                )}

                {/* ══════════════ MY ACCOUNT ══════════════ */}
                {activeTab === 'account' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: 600 }}>
                        {accountMsg.text && (
                            <div style={{ background: accountMsg.type === 'error' ? 'rgba(239,68,68,0.1)' : 'rgba(34,197,94,0.1)', border: `1px solid ${accountMsg.type === 'error' ? 'rgba(239,68,68,0.3)' : 'rgba(34,197,94,0.3)'}`, color: accountMsg.type === 'error' ? '#ef4444' : '#22c55e', borderRadius: '10px', padding: '0.75rem 1rem', fontSize: '0.875rem' }}>
                                {accountMsg.text}
                            </div>
                        )}

                        {/* Personal details */}
                        <div className="glass" style={{ borderRadius: '16px', padding: '1.75rem' }}>
                            <h3 style={{ margin: '0 0 1.25rem', fontWeight: '700' }}>Personal Details</h3>
                            <form onSubmit={handleUpdateProfile} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                <div>
                                    <label style={labelStyle}>Full Name</label>
                                    <input type="text" required value={accountForm.name} onChange={e => setAccountForm(p => ({ ...p, name: e.target.value }))} style={inputStyle} />
                                </div>
                                <div>
                                    <label style={labelStyle}>Email Address</label>
                                    <input type="email" disabled value={customer.email} style={{ ...inputStyle, opacity: 0.55, cursor: 'not-allowed' }} />
                                </div>
                                <div>
                                    <label style={labelStyle}>Phone Number</label>
                                    <input type="tel" value={accountForm.phone} onChange={e => setAccountForm(p => ({ ...p, phone: e.target.value }))} placeholder="+44 7700 900000" style={inputStyle} />
                                </div>
                                <button type="submit" disabled={accountLoading} className="btn" style={{ background: 'var(--primary)', color: 'white', padding: '0.7rem 1.5rem', fontWeight: '700', opacity: accountLoading ? 0.7 : 1, alignSelf: 'flex-start' }}>
                                    Save Changes
                                </button>
                            </form>
                        </div>

                        {/* Change password */}
                        <div className="glass" style={{ borderRadius: '16px', padding: '1.75rem' }}>
                            <h3 style={{ margin: '0 0 1.25rem', fontWeight: '700' }}>Change Password</h3>
                            <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                <div>
                                    <label style={labelStyle}>Current Password</label>
                                    <input type="password" required value={passwordForm.current} onChange={e => setPasswordForm(p => ({ ...p, current: e.target.value }))} placeholder="••••••••" style={inputStyle} />
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                    <div>
                                        <label style={labelStyle}>New Password</label>
                                        <input type="password" required value={passwordForm.next} onChange={e => setPasswordForm(p => ({ ...p, next: e.target.value }))} placeholder="Min. 8 chars" style={inputStyle} />
                                    </div>
                                    <div>
                                        <label style={labelStyle}>Confirm New</label>
                                        <input type="password" required value={passwordForm.confirm} onChange={e => setPasswordForm(p => ({ ...p, confirm: e.target.value }))} placeholder="Repeat" style={inputStyle} />
                                    </div>
                                </div>
                                <button type="submit" disabled={accountLoading} className="btn" style={{ background: '#374151', color: 'white', padding: '0.7rem 1.5rem', fontWeight: '700', opacity: accountLoading ? 0.7 : 1, alignSelf: 'flex-start' }}>
                                    Update Password
                                </button>
                            </form>
                        </div>

                        {/* Sign out */}
                        <div className="glass" style={{ borderRadius: '16px', padding: '1.75rem', border: '1px solid rgba(239,68,68,0.2)' }}>
                            <h3 style={{ margin: '0 0 0.4rem', fontWeight: '700', color: '#ef4444' }}>Sign Out</h3>
                            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', margin: '0 0 1rem' }}>You'll need to sign in again to access your portal.</p>
                            <button onClick={handleLogout} className="btn" style={{ background: 'rgba(239,68,68,0.08)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.2)', fontWeight: '700' }}>Sign Out</button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default CustomerPortal;
