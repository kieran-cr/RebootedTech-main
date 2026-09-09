import React, { useState } from 'react';
import logo from './logo.png';

const AdminLogin = ({ onLogin, onBack }) => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [showPass, setShowPass] = useState(false);

    const handleLogin = async (e) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);
        try {
            const res = await fetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await res.json();
            if (data.success) {
                onLogin(data);
            } else {
                setError(data.message || 'Invalid credentials. Access denied.');
            }
        } catch (err) {
            setError('System offline. Please check connection.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'linear-gradient(135deg, #0a0a0a 0%, #111111 40%, #1a0a00 100%)',
            position: 'relative',
            overflow: 'hidden',
            padding: '2rem 1rem'
        }}>
            {/* Ambient glow orbs */}
            <div style={{
                position: 'absolute', top: '-10%', left: '-10%',
                width: '500px', height: '500px', borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(255,107,0,0.12) 0%, transparent 70%)',
                pointerEvents: 'none'
            }} />
            <div style={{
                position: 'absolute', bottom: '-15%', right: '-10%',
                width: '600px', height: '600px', borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(255,107,0,0.08) 0%, transparent 70%)',
                pointerEvents: 'none'
            }} />
            {/* Grid overlay */}
            <div style={{
                position: 'absolute', inset: 0, pointerEvents: 'none',
                backgroundImage: 'linear-gradient(rgba(255,107,0,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,107,0,0.03) 1px, transparent 1px)',
                backgroundSize: '60px 60px'
            }} />

            <div className="animate-fade-in" style={{ width: '100%', maxWidth: '440px', position: 'relative', zIndex: 1 }}>
                {/* Card */}
                <div style={{
                    background: 'rgba(15,15,15,0.95)',
                    border: '1px solid rgba(255,107,0,0.2)',
                    borderRadius: '20px',
                    padding: '3rem 2.5rem',
                    boxShadow: '0 0 60px rgba(255,107,0,0.08), 0 25px 50px rgba(0,0,0,0.6)',
                    backdropFilter: 'blur(20px)'
                }}>
                    {/* Top strip */}
                    <div style={{
                        height: '3px',
                        background: 'linear-gradient(90deg, transparent, #ff6b00, #ff9500, #ff6b00, transparent)',
                        borderRadius: '3px 3px 0 0',
                        margin: '-3rem -2.5rem 2.5rem',
                        opacity: 0.8
                    }} />

                    {/* Header */}
                    <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
                        <img
                            src={logo}
                            alt="Rebooted Tech"
                            style={{ width: 72, display: 'block', margin: '0 auto 1.25rem', filter: 'drop-shadow(0 0 12px rgba(255,107,0,0.5))' }}
                        />
                        <div style={{
                            display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
                            background: 'rgba(255,107,0,0.1)', border: '1px solid rgba(255,107,0,0.25)',
                            borderRadius: '20px', padding: '0.3rem 0.85rem', marginBottom: '1rem'
                        }}>
                            <span style={{ fontSize: '0.65rem', color: '#ff6b00', fontWeight: '700', letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                                🔒 Secure Admin Access
                            </span>
                        </div>
                        <h1 style={{ fontSize: '1.6rem', fontWeight: '800', color: '#f1f5f9', margin: '0 0 0.4rem', letterSpacing: '-0.02em' }}>
                            Staff Dashboard
                        </h1>
                        <p style={{ color: '#64748b', fontSize: '0.85rem', margin: 0 }}>
                            Authorised personnel only
                        </p>
                    </div>

                    <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                        {/* Username */}
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.8rem', fontWeight: '600', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                                Username
                            </label>
                            <div style={{ position: 'relative' }}>
                                <span style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', fontSize: '1rem', opacity: 0.5 }}>👤</span>
                                <input
                                    type="text"
                                    placeholder="Enter username"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    required
                                    autoComplete="username"
                                    style={{
                                        width: '100%', boxSizing: 'border-box',
                                        background: 'rgba(255,255,255,0.04)',
                                        border: '1px solid rgba(255,255,255,0.1)',
                                        borderRadius: '10px', padding: '0.85rem 1rem 0.85rem 2.6rem',
                                        color: '#f1f5f9', fontSize: '0.95rem', outline: 'none',
                                        transition: 'border-color 0.2s, box-shadow 0.2s'
                                    }}
                                    onFocus={e => { e.target.style.borderColor = 'rgba(255,107,0,0.5)'; e.target.style.boxShadow = '0 0 0 3px rgba(255,107,0,0.08)'; }}
                                    onBlur={e => { e.target.style.borderColor = 'rgba(255,255,255,0.1)'; e.target.style.boxShadow = 'none'; }}
                                />
                            </div>
                        </div>

                        {/* Password */}
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.8rem', fontWeight: '600', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                                Password
                            </label>
                            <div style={{ position: 'relative' }}>
                                <span style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', fontSize: '1rem', opacity: 0.5 }}>🔑</span>
                                <input
                                    type={showPass ? 'text' : 'password'}
                                    placeholder="Enter password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                    autoComplete="current-password"
                                    style={{
                                        width: '100%', boxSizing: 'border-box',
                                        background: 'rgba(255,255,255,0.04)',
                                        border: '1px solid rgba(255,255,255,0.1)',
                                        borderRadius: '10px', padding: '0.85rem 3rem 0.85rem 2.6rem',
                                        color: '#f1f5f9', fontSize: '0.95rem', outline: 'none',
                                        transition: 'border-color 0.2s, box-shadow 0.2s'
                                    }}
                                    onFocus={e => { e.target.style.borderColor = 'rgba(255,107,0,0.5)'; e.target.style.boxShadow = '0 0 0 3px rgba(255,107,0,0.08)'; }}
                                    onBlur={e => { e.target.style.borderColor = 'rgba(255,255,255,0.1)'; e.target.style.boxShadow = 'none'; }}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPass(p => !p)}
                                    style={{
                                        position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)',
                                        background: 'none', border: 'none', cursor: 'pointer', fontSize: '1rem', opacity: 0.5, padding: '0.25rem'
                                    }}
                                    tabIndex={-1}
                                    aria-label={showPass ? 'Hide password' : 'Show password'}
                                >
                                    {showPass ? '🙈' : '👁️'}
                                </button>
                            </div>
                        </div>

                        {/* Error */}
                        {error && (
                            <div style={{
                                display: 'flex', alignItems: 'center', gap: '0.5rem',
                                background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)',
                                borderRadius: '8px', padding: '0.7rem 1rem'
                            }}>
                                <span style={{ fontSize: '0.95rem' }}>⚠️</span>
                                <p style={{ color: '#f87171', fontSize: '0.85rem', margin: 0, fontWeight: '600' }}>{error}</p>
                            </div>
                        )}

                        {/* Submit */}
                        <button
                            type="submit"
                            disabled={isLoading}
                            style={{
                                width: '100%', padding: '0.95rem',
                                background: isLoading ? 'rgba(255,107,0,0.4)' : 'linear-gradient(135deg, #ff6b00, #ff8c00)',
                                border: 'none', borderRadius: '10px',
                                color: '#fff', fontSize: '1rem', fontWeight: '700',
                                cursor: isLoading ? 'not-allowed' : 'pointer',
                                boxShadow: isLoading ? 'none' : '0 4px 20px rgba(255,107,0,0.35)',
                                transition: 'all 0.2s', letterSpacing: '0.02em',
                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem'
                            }}
                            onMouseEnter={e => { if (!isLoading) e.currentTarget.style.transform = 'translateY(-1px)'; }}
                            onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; }}
                        >
                            {isLoading ? (
                                <>
                                    <span style={{ display: 'inline-block', width: '1rem', height: '1rem', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
                                    Authenticating…
                                </>
                            ) : (
                                <> 🔓 Sign In to Dashboard </>
                            )}
                        </button>
                    </form>

                    {/* Divider */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', margin: '1.5rem 0 1rem' }}>
                        <div style={{ flex: 1, height: '1px', background: 'rgba(255,255,255,0.07)' }} />
                        <span style={{ color: '#334155', fontSize: '0.75rem' }}>or</span>
                        <div style={{ flex: 1, height: '1px', background: 'rgba(255,255,255,0.07)' }} />
                    </div>

                    <button
                        type="button"
                        onClick={onBack}
                        style={{
                            width: '100%', padding: '0.75rem',
                            background: 'transparent',
                            border: '1px solid rgba(255,255,255,0.08)',
                            borderRadius: '10px', color: '#475569', fontSize: '0.9rem',
                            cursor: 'pointer', transition: 'all 0.2s'
                        }}
                        onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.15)'; e.currentTarget.style.color = '#94a3b8'; }}
                        onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; e.currentTarget.style.color = '#475569'; }}
                    >
                        ← Back to site
                    </button>

                    {/* Footer note */}
                    <p style={{ textAlign: 'center', color: '#1e293b', fontSize: '0.72rem', marginTop: '1.75rem', marginBottom: 0 }}>
                        All login attempts are logged and monitored.
                    </p>
                </div>
            </div>

            <style>{`
                @keyframes spin { to { transform: rotate(360deg); } }
            `}</style>
        </div>
    );
};

export default AdminLogin;
