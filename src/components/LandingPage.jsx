import React, { useState, useEffect, useRef } from 'react';
import logo from './logo.png';

const SERVICES = [
    {
        icon: '📱',
        title: 'Phone Repair',
        desc: 'Screen replacements, battery swaps, water damage recovery & more. Most phone repairs are done same-day.',
        tag: 'Most Popular',
    },
    {
        icon: '💻',
        title: 'Laptop Repair',
        desc: 'Keyboard replacements, SSD upgrades, motherboard repairs, software troubleshooting & OS reinstalls.',
        tag: null,
    },
    {
        icon: '📟',
        title: 'Tablet Repair',
        desc: 'iPad & Android tablet screen replacements, charging port repairs, and button fixes done with care.',
        tag: null,
    },
    {
        icon: '💾',
        title: 'Data Recovery',
        desc: 'Recover precious photos and files from damaged, water-logged, or failed devices.',
        tag: 'Specialist',
    },
];

const FEATURES = [
    { icon: '⚡', title: 'Same-Day Repairs', desc: 'Most repairs completed within hours, not days.' },
    { icon: '🛡️', title: '12-Month Warranty', desc: 'Parts & labour covered for 12 months. Board-level repairs carry a 6-month warranty.' },
    { icon: '🔒', title: 'No Fix, No Fee', desc: "You only pay when your device is fully repaired." },
    { icon: '🔍', title: 'Free Diagnostics', desc: "Bring it in — we'll assess the issue at no charge." },
];

function useCountUp(target, duration, active) {
    const [value, setValue] = useState(0);
    useEffect(() => {
        if (!active) return;
        let start = 0;
        const steps = 60;
        const step = target / steps;
        const ms = duration / steps;
        const timer = setInterval(() => {
            start += step;
            if (start >= target) { setValue(target); clearInterval(timer); }
            else setValue(Math.floor(start));
        }, ms);
        return () => clearInterval(timer);
    }, [active, target, duration]);
    return value;
}

const LandingPage = ({ onTrack, onAdmin, onBook, onPortal, onLocations }) => {
    const [orderId, setOrderId] = useState('');
    const statsRef = useRef(null);
    const [statsVisible, setStatsVisible] = useState(false);

    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => { if (entry.isIntersecting) setStatsVisible(true); },
            { threshold: 0.3 }
        );
        if (statsRef.current) observer.observe(statsRef.current);
        return () => observer.disconnect();
    }, []);

    const repairs = useCountUp(5000, 2000, statsVisible);
    const satisfaction = useCountUp(98, 1500, statsVisible);
    const years = useCountUp(7, 1000, statsVisible);

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && orderId) onTrack(orderId);
    };

    const scrollToTrack = () =>
        document.getElementById('track-section')?.scrollIntoView({ behavior: 'smooth' });

    return (
        <div style={{ minHeight: '100vh', background: 'var(--bg-subtle)', overflowX: 'hidden' }}>

            {/* ── HERO ─────────────────────────────────────────────── */}
            <section style={{ position: 'relative', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                <div className="live-gradient-bg" style={{ position: 'absolute', inset: 0, zIndex: 0 }} />

                {/* glow orbs */}
                <div style={{ position: 'absolute', top: '12%', left: '8%', width: 480, height: 480, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,107,0,0.18) 0%, transparent 70%)', filter: 'blur(50px)', zIndex: 1 }} />
                <div style={{ position: 'absolute', bottom: '8%', right: '4%', width: 560, height: 560, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,107,0,0.1) 0%, transparent 70%)', filter: 'blur(70px)', zIndex: 1 }} />

                <div className="animate-fade-in" style={{ position: 'relative', zIndex: 2, textAlign: 'center', padding: '2rem', maxWidth: 920, margin: '0 auto' }}>
                    {/* Logo */}
                    <img
                        src={logo}
                        alt="Rebooted Tech"
                        className="logo-glow"
                        style={{ width: 140, display: 'block', margin: '0 auto 2.5rem' }}
                    />

                    {/* Pill badge */}
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(255,107,0,0.15)', border: '1px solid rgba(255,107,0,0.3)', borderRadius: 100, padding: '0.4rem 1.1rem', marginBottom: '1.75rem', color: '#ff8533', fontSize: '0.8rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                        <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#ff6b00', display: 'inline-block', animation: 'pulse 2s infinite' }} />
                        Milton Keynes Trusted Repair Specialists
                    </div>

                    {/* Headline */}
                    <h1 style={{ fontSize: 'clamp(2.6rem, 6.5vw, 5.2rem)', fontWeight: 800, lineHeight: 1.08, letterSpacing: '-0.035em', color: 'white', marginBottom: '1.5rem' }}>
                        Your Device,{' '}
                        <span style={{ background: 'linear-gradient(135deg, #ff6b00, #ff9955)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
                            Fixed Fast.
                        </span>
                    </h1>

                    {/* Sub */}
                    <p style={{ fontSize: 'clamp(1rem, 2vw, 1.2rem)', color: 'rgba(255,255,255,0.62)', maxWidth: 580, margin: '0 auto 2.75rem', lineHeight: 1.7, fontWeight: 400 }}>
                        Expert repairs for phones, laptops & tablets. Same-day turnaround with every repair backed by a 12-month warranty.
                    </p>

                    {/* CTA buttons */}
                    <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap', alignItems: 'center' }}>
                        <button onClick={onBook} className="hero-btn-primary">
                            Book a Repair &rarr;
                        </button>
                        <button onClick={onBook} className="hero-btn-quote">
                            💬 Get a Free Quote
                        </button>
                        <button onClick={onLocations} className="hero-btn-ghost">
                            📍 See Locations & Services
                        </button>
                    </div>
                    <p
                        onClick={scrollToTrack}
                        style={{ marginTop: '1.4rem', color: 'rgba(255,255,255,0.4)', fontSize: '0.82rem', cursor: 'pointer', letterSpacing: '0.02em' }}
                    >
                        Already have a repair? <span style={{ textDecoration: 'underline', color: 'rgba(255,255,255,0.6)' }}>Track it here &darr;</span>
                    </p>
                    <p
                        onClick={onPortal}
                        style={{ marginTop: '0.6rem', color: 'rgba(255,255,255,0.35)', fontSize: '0.78rem', cursor: 'pointer', letterSpacing: '0.02em' }}
                    >
                        Have an account? <span style={{ textDecoration: 'underline', color: 'rgba(255,255,255,0.55)' }}>Sign in to your portal &rarr;</span>
                    </p>
                </div>

                {/* scroll hint */}
                <div style={{ position: 'absolute', bottom: '2.5rem', left: '50%', transform: 'translateX(-50%)', zIndex: 2, opacity: 0.4 }}>
                    <div style={{ width: 1, height: 44, background: 'linear-gradient(to bottom, transparent, white)', margin: '0 auto' }} />
                </div>
            </section>

            {/* ── STATS ────────────────────────────────────────────── */}
            <section ref={statsRef} style={{ background: 'var(--card-bg)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)', padding: '3.5rem 2rem' }}>
                <div style={{ maxWidth: 800, margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '2rem', textAlign: 'center' }}>
                    {[
                        { value: repairs, suffix: '+', label: 'Devices Repaired' },
                        { value: satisfaction, suffix: '%', label: 'Customer Satisfaction' },
                        { value: years, suffix: ' yrs', label: 'Years Experience' },
                    ].map((s, i) => (
                        <div key={i}>
                            <div style={{ fontSize: 'clamp(2rem, 4.5vw, 3.2rem)', fontWeight: 800, color: 'var(--primary)', lineHeight: 1 }}>
                                {s.value}{s.suffix}
                            </div>
                            <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: '0.6rem', fontWeight: 500 }}>{s.label}</div>
                        </div>
                    ))}
                </div>
            </section>

            {/* ── SERVICES ─────────────────────────────────────────── */}
            <section style={{ padding: '5.5rem 2rem', maxWidth: 1100, margin: '0 auto' }}>
                <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
                    <p style={{ color: 'var(--primary)', fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '0.7rem' }}>What We Fix</p>
                    <h2 style={{ fontSize: 'clamp(1.8rem, 3vw, 2.6rem)', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.025em' }}>Repair Services</h2>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.25rem' }}>
                    {SERVICES.map((s, i) => (
                        <div key={i} className="glass service-card" style={{ padding: '2rem 1.75rem', position: 'relative' }}>
                            {s.tag && (
                                <span className="service-tag">{s.tag}</span>
                            )}
                            <div style={{ fontSize: '2.4rem', marginBottom: '1rem', lineHeight: 1 }}>{s.icon}</div>
                            <h3 style={{ color: 'var(--text-main)', fontWeight: 700, fontSize: '1.05rem', marginBottom: '0.65rem' }}>{s.title}</h3>
                            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', lineHeight: 1.65 }}>{s.desc}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* ── WHY US ───────────────────────────────────────────── */}
            <section style={{ background: 'var(--card-bg)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)', padding: '5.5rem 2rem' }}>
                <div style={{ maxWidth: 1100, margin: '0 auto' }}>
                    <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
                        <p style={{ color: 'var(--primary)', fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '0.7rem' }}>Why Rebooted Tech</p>
                        <h2 style={{ fontSize: 'clamp(1.8rem, 3vw, 2.6rem)', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.025em' }}>Repair done right, every time.</h2>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '2rem' }}>
                        {FEATURES.map((f, i) => (
                            <div key={i} className="feature-item">
                                <div className="feature-icon-wrap">{f.icon}</div>
                                <h3 style={{ color: 'var(--text-main)', fontWeight: 700, fontSize: '1rem', margin: '0.75rem 0 0.4rem' }}>{f.title}</h3>
                                <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', lineHeight: 1.65 }}>{f.desc}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── QUOTE ENQUIRY BANNER ─────────────────────────────── */}
            <section style={{ padding: '0 2rem 0', maxWidth: 1100, margin: '0 auto' }}>
                <div className="quote-banner">
                    <div className="quote-banner-icon">💬</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <h3 style={{ color: 'var(--text-main)', fontWeight: 800, fontSize: 'clamp(1.1rem, 2vw, 1.4rem)', marginBottom: '0.35rem', letterSpacing: '-0.02em' }}>Not sure what your repair will cost?</h3>
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: 1.6, margin: 0 }}>Send us a quick enquiry and we'll get back to you with a no-obligation quote — usually within the hour.</p>
                    </div>
                    <button onClick={onBook} className="quote-banner-btn">Get a Free Quote &rarr;</button>
                </div>
            </section>

            {/* ── TRACK YOUR REPAIR ────────────────────────────────── */}
            <section id="track-section" style={{ padding: '5.5rem 2rem', maxWidth: 580, margin: '0 auto', textAlign: 'center' }}>
                <p style={{ color: 'var(--primary)', fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '0.7rem' }}>Real-Time Updates</p>
                <h2 style={{ fontSize: 'clamp(1.8rem, 3vw, 2.6rem)', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.025em', marginBottom: '0.8rem' }}>Track Your Repair</h2>
                <p style={{ color: 'var(--text-muted)', fontSize: '1rem', marginBottom: '2.5rem', lineHeight: 1.7 }}>
                    Get live status updates the moment anything changes on your repair.
                </p>
                <div className="glass" style={{ padding: '2.25rem', borderRadius: 18 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                        <input
                            type="text"
                            className="input-tracking"
                            placeholder="Enter your order number (e.g. RT123)"
                            value={orderId}
                            onChange={(e) => setOrderId(e.target.value)}
                            onKeyDown={handleKeyDown}
                            style={{ maxWidth: '100%', width: '100%' }}
                        />
                        <button
                            className="btn btn-primary"
                            style={{ width: '100%', fontSize: '1rem', padding: '0.95rem', borderRadius: 10 }}
                            onClick={() => orderId && onTrack(orderId)}
                        >
                            Track Progress &rarr;
                        </button>
                    </div>
                </div>
            </section>

            {/* ── BOOK / QUOTE SPLIT CARDS ──────────────────────── */}
            <section style={{ padding: '0 2rem 5.5rem', maxWidth: 1100, margin: '0 auto' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.25rem' }}>

                    {/* Book a Repair card */}
                    <div className="action-card action-card--book">
                        <div className="action-card__eyebrow">Same-day available</div>
                        <div className="action-card__icon">🔧</div>
                        <h3 className="action-card__title">Book a Repair</h3>
                        <p className="action-card__desc">Drop off or send in your device. Most repairs are completed the same day with a full 12-month warranty.</p>
                        <button onClick={onBook} className="action-card__btn action-card__btn--primary">
                            Book Now &rarr;
                        </button>
                    </div>

                    {/* Get a Quote card */}
                    <div className="action-card action-card--quote">
                        <div className="action-card__eyebrow">No obligation · Free</div>
                        <div className="action-card__icon">💬</div>
                        <h3 className="action-card__title">Get a Free Quote</h3>
                        <p className="action-card__desc">Not sure on cost? Send us the details and we'll come back to you with a transparent, no-obligation quote — usually within the hour.</p>
                        <button onClick={onBook} className="action-card__btn action-card__btn--quote">
                            Request a Quote &rarr;
                        </button>
                    </div>

                </div>
            </section>

            {/* ── FOOTER ───────────────────────────────────────────── */}
            <footer style={{ borderTop: '1px solid var(--border)', padding: '2.5rem 2rem', textAlign: 'center' }}>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.83rem', marginBottom: '0.85rem' }}>
                    &copy; {new Date().getFullYear()} Rebooted Tech. All rights reserved.
                </p>
                <button
                    onClick={onAdmin}
                    style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.78rem', textDecoration: 'underline', opacity: 0.45 }}
                >
                    Staff Login
                </button>
            </footer>
        </div>
    );
};

export default LandingPage;
