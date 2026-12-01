import { shortReference } from '../../shared/references';
import { bookingPhoto } from '../lib/bookingPhoto';
import React, { useState, useEffect } from 'react';
import DatePicker from 'react-datepicker';
import "react-datepicker/dist/react-datepicker.css";

const BookingView = ({ onBook, onQuote, onBack, businessSettings }) => {
    const [mode, setMode] = useState('booking'); // 'booking' or 'quote'
    const [step, setStep] = useState(1); // 1: Date/Time, 2: Details
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [selectedSlot, setSelectedSlot] = useState(null);
    const [bookedSlots, setBookedSlots] = useState([]);
    const [publicSettings, setPublicSettings] = useState(null);

    const [bookingData, setBookingData] = useState({
        customer: '',
        email: '',
        phone: '',
        device: '',
        issue: '',
        priority: 'Normal',
        photo: null,
        appointmentDate: null,
        appointmentSlot: null
    });
    const [savedBooking, setSavedBooking] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState('');
    const requestId = React.useRef(shortReference('REQ'));

    // Quote form state
    const [quoteData, setQuoteData] = useState({
        name: '',
        email: '',
        phone: '',
        deviceType: '',
        message: ''
    });
    const [isQuoteSubmitted, setIsQuoteSubmitted] = useState(false);
    const [isQuoteSubmitting, setIsQuoteSubmitting] = useState(false);

    // Fetch appointments for selected date
    useEffect(() => {
        const fetchSlots = async () => {
            try {
                const res = await fetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/appointments?date=${selectedDate.toISOString()}`);
                const data = await res.json();
                setBookedSlots(data.map(a => a.timeSlot));
            } catch (err) {
                console.error("Failed to fetch slots:", err);
            }
        };
        fetchSlots();
        setSelectedSlot(null); // Reset slot selection on date change
    }, [selectedDate]);

    // Fetch public business hours if not supplied by admin session
    useEffect(() => {
        if (businessSettings?.businessHours) return;
        fetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/settings/public`)
            .then(r => r.ok ? r.json() : null)
            .then(data => { if (data) setPublicSettings(data); })
            .catch(() => {});
    }, [businessSettings]);

    const [photoLoading, setPhotoLoading] = useState(false);
    const handleFileChange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setPhotoLoading(true);
        setSubmitError('');
        try { const photo = await bookingPhoto(file); setBookingData(prev => ({ ...prev, photo })); }
        catch (err) { setSubmitError(err.message); }
        finally { setPhotoLoading(false); }
    };

    const handleSlotSelect = (slot) => {
        setSelectedSlot(slot);
        setBookingData(prev => ({
            ...prev,
            appointmentDate: selectedDate,
            appointmentSlot: slot
        }));
    };

    const effectiveSettings = businessSettings?.businessHours ? businessSettings : publicSettings;

    // Returns true if the given date is a day the shop is open (used by DatePicker)
    const isDateOpen = (date) => {
        if (!effectiveSettings?.businessHours) return true;
        const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });
        const day = effectiveSettings.businessHours[dayName];
        return !day || day.isOpen !== false;
    };

    const timeSlots = [
        "09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM",
        "12:00 PM", "12:30 PM", "01:00 PM", "01:30 PM", "02:00 PM", "02:30 PM",
        "03:00 PM", "03:30 PM", "04:00 PM", "04:30 PM", "05:00 PM"
    ].filter(slot => {
        if (!effectiveSettings?.businessHours) return true;
        const dayName = selectedDate.toLocaleDateString('en-US', { weekday: 'long' });
        const daySettings = effectiveSettings.businessHours[dayName];

        // Default to open if not defined, but if defined and closed, remove.
        if (daySettings && daySettings.isOpen === false) return false;

        if (daySettings && daySettings.open && daySettings.close) {
            // Parse slot time
            const [time, modifier] = slot.split(' ');
            let [hours, minutes] = time.split(':');
            if (hours === '12') hours = '00';
            if (modifier === 'PM') hours = parseInt(hours, 10) + 12;
            else hours = parseInt(hours, 10); // AM

            // Format to HH:mm comparison string
            const slotTime = `${hours.toString().padStart(2, '0')}:${minutes}`;

            // Allow if >= open AND < close (assuming close is when shop closes, so last appointment must be before)
            if (slotTime < daySettings.open || slotTime >= daySettings.close) return false;
        }
        return true;
    });

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (isSubmitting) return;
        setIsSubmitting(true);
        setSubmitError('');
        try {
            const saved = await onBook({ ...bookingData, id: requestId.current, appointmentDate: selectedDate, appointmentSlot: selectedSlot });
            if (!saved?.id) throw new Error('Your booking could not be saved. Please retry.');
            setSavedBooking(saved);
        } catch (err) {
            setSubmitError(err.message || 'Unable to save your booking. Please retry.');
            if (err.status === 409) setStep(1);
        } finally { setIsSubmitting(false); }
    };

    const handleQuoteSubmit = async (e) => {
        e.preventDefault();
        setIsQuoteSubmitting(true);
        try {
            await onQuote(quoteData);
            setIsQuoteSubmitted(true);
        } catch (err) {
            console.error("Quote submission error:", err);
            alert("Something went wrong. Please try again.");
        } finally {
            setIsQuoteSubmitting(false);
        }
    };

    // --- Quote Submitted Confirmation ---
    if (isQuoteSubmitted) {
        return (
            <div className="container animate-fade-in" style={{ textAlign: 'center', paddingTop: '10vh' }}>
                <div className="glass" style={{ padding: '4rem', maxWidth: '600px', margin: '0 auto' }}>
                    <div style={{
                        width: '80px',
                        height: '80px',
                        background: 'var(--success)',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 2rem'
                    }}>
                        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                    </div>
                    <h2 style={{ fontSize: '2rem', marginBottom: '1rem' }}>Quote Request Sent!</h2>
                    <p style={{ color: 'var(--text-muted)', marginBottom: '2rem', fontSize: '1.1rem', lineHeight: '1.6' }}>
                        Thank you for your enquiry. We've received your message and will get back to you as soon as possible with a quote.
                    </p>
                    <div style={{ background: 'var(--bg-subtle)', padding: '1.5rem', borderRadius: '8px', marginBottom: '2rem', textAlign: 'left' }}>
                        <div style={{ fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.75rem' }}>Your Details</div>
                        <div style={{ marginBottom: '0.4rem' }}><strong>Name:</strong> {quoteData.name}</div>
                        <div style={{ marginBottom: '0.4rem' }}><strong>Email:</strong> {quoteData.email}</div>
                        <div style={{ marginBottom: '0.4rem' }}><strong>Device:</strong> {quoteData.deviceType}</div>
                    </div>
                    <button onClick={() => window.location.href = '/'} className="btn btn-primary" style={{ width: '100%' }}>
                        Back to Home
                    </button>
                </div>
            </div>
        );
    }

    // --- Booking Submitted Confirmation ---
    if (savedBooking) {
        return (
            <div className="container animate-fade-in" style={{ textAlign: 'center', paddingTop: '10vh' }}>
                <div className="glass" style={{ padding: '4rem', maxWidth: '600px', margin: '0 auto' }}>
                    <div style={{
                        width: '80px',
                        height: '80px',
                        background: 'var(--success)',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 2rem'
                    }}>
                        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                    </div>
                    <h2 style={{ fontSize: '2rem', marginBottom: '1rem' }}>Booking request received</h2>
                    <div style={{ marginBottom: '2rem' }}>
                        <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>YOUR TRACKING ID</div>
                        <div style={{ fontSize: '2.5rem', fontWeight: '900', color: 'var(--primary)', letterSpacing: '2px' }}>{savedBooking.id}</div>
                    </div>
                    <div style={{ background: 'var(--bg-subtle)', padding: '1rem', borderRadius: '8px', marginBottom: '2rem' }}>
                        <div style={{ fontWeight: '700' }}>Requested drop-off appointment</div>
                        <div>
                            {savedBooking.appointmentDate ? new Date(savedBooking.appointmentDate).toLocaleDateString('en-GB', { timeZone: 'Europe/London', dateStyle: 'full' }) : "Date pending"}
                        </div>
                        <div style={{ color: 'var(--primary)', fontWeight: '800', fontSize: '1.2rem' }}>
                            {savedBooking.appointmentSlot || "Time pending"}
                        </div>
                    </div>
                    <div style={{ marginBottom: '2rem', padding: '1rem', background: '#f8fafc', borderRadius: '8px', border: '1px dashed var(--border)' }}>
                        <div style={{ fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Drop-off Location</div>
                        <div style={{ fontWeight: '600', color: 'var(--text-main)' }}>
                            Suite 122 MK Business Centre,<br />
                            Milton Keynes MK14 6GD
                        </div>
                    </div>
                    <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', fontSize: '1.1rem' }}>
                        Your booking request is pending validation. We’ll message you on WhatsApp when it is approved, or suggest another day and time if needed. Please wait for confirmation before attending. <b>Please keep this ID for tracking.</b>
                    </p>

                    {/* Portal CTA */}
                    <div style={{ background: 'linear-gradient(135deg, rgba(255,107,0,0.08), rgba(255,107,0,0.04))', border: '1.5px solid rgba(255,107,0,0.25)', borderRadius: '14px', padding: '1.25rem 1.5rem', marginBottom: '2rem', textAlign: 'left' }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                            <span style={{ fontSize: '1.4rem', flexShrink: 0, marginTop: '0.1rem' }}>📲</span>
                            <div style={{ flex: 1 }}>
                                <div style={{ fontWeight: '800', fontSize: '0.95rem', marginBottom: '0.3rem', color: 'var(--text-main)' }}>Track your repair online</div>
                                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0 0 0.85rem', lineHeight: 1.55 }}>
                                    Create a free account to track your repair in real-time, message our team, and get notified at every step — no more waiting for updates.
                                </p>
                                <button
                                    onClick={() => window.location.href = '/portal'}
                                    style={{ background: 'var(--primary)', color: 'white', border: 'none', borderRadius: '8px', padding: '0.6rem 1.25rem', fontSize: '0.85rem', fontWeight: '700', cursor: 'pointer', fontFamily: 'inherit' }}
                                >
                                    Create My Account &rarr;
                                </button>
                            </div>
                        </div>
                    </div>

                    <button onClick={() => window.location.href = '/'} className="btn btn-primary" style={{ width: '100%' }}>
                        Back to Home
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="container animate-fade-in">
            <button onClick={onBack} className="btn" style={{ color: 'var(--text-muted)', marginBottom: '2rem', padding: '0.5rem 0' }}>
                ← Back
            </button>

            <div className="glass" style={{ padding: '3rem', maxWidth: '800px', margin: '0 auto' }}>
                <h2 style={{ fontSize: '2.5rem', marginBottom: '1rem', color: 'var(--primary)' }}>Book a Repair or Get a Quote</h2>
                <p style={{ marginBottom: '2rem', color: 'var(--text-muted)' }}>
                    Choose an option below to book a repair appointment or send us a quick quote enquiry.
                </p>

                {/* Mode Toggle */}
                <div style={{ display: 'flex', gap: '0', marginBottom: '2rem', borderRadius: '10px', overflow: 'hidden', border: '2px solid var(--border)' }}>
                    <button
                        onClick={() => setMode('booking')}
                        style={{
                            flex: 1,
                            padding: '0.9rem 1.5rem',
                            border: 'none',
                            cursor: 'pointer',
                            fontWeight: '700',
                            fontSize: '0.95rem',
                            transition: 'all 0.2s ease',
                            background: mode === 'booking' ? 'var(--primary)' : 'transparent',
                            color: mode === 'booking' ? 'white' : 'var(--text-main)'
                        }}
                    >
                        📅 Book a Repair
                    </button>
                    <button
                        onClick={() => setMode('quote')}
                        style={{
                            flex: 1,
                            padding: '0.9rem 1.5rem',
                            border: 'none',
                            cursor: 'pointer',
                            fontWeight: '700',
                            fontSize: '0.95rem',
                            transition: 'all 0.2s ease',
                            background: mode === 'quote' ? 'var(--primary)' : 'transparent',
                            color: mode === 'quote' ? 'white' : 'var(--text-main)'
                        }}
                    >
                        💬 Get a Quote
                    </button>
                </div>

                {/* ===== Quote Form ===== */}
                {mode === 'quote' && (
                    <form onSubmit={handleQuoteSubmit} className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>Full Name</label>
                            <input
                                type="text"
                                className="input-tracking"
                                style={{ maxWidth: '100%' }}
                                placeholder="John Doe"
                                value={quoteData.name}
                                onChange={e => setQuoteData({ ...quoteData, name: e.target.value })}
                                required
                            />
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>Email Address</label>
                                <input
                                    type="email"
                                    className="input-tracking"
                                    style={{ maxWidth: '100%' }}
                                    placeholder="john@example.com"
                                    value={quoteData.email}
                                    onChange={e => setQuoteData({ ...quoteData, email: e.target.value })}
                                    required
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>Mobile Number <span style={{ color: 'var(--text-muted)', fontWeight: '400', fontSize: '0.85rem' }}>(optional)</span></label>
                                <input
                                    type="tel"
                                    className="input-tracking"
                                    style={{ maxWidth: '100%' }}
                                    placeholder="07123 456789"
                                    value={quoteData.phone}
                                    onChange={e => setQuoteData({ ...quoteData, phone: e.target.value })}
                                />
                            </div>
                        </div>

                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>Device Type</label>
                            <input
                                type="text"
                                className="input-tracking"
                                style={{ maxWidth: '100%' }}
                                placeholder="e.g. iPhone 15 Pro Max, Samsung Galaxy S24, MacBook Pro..."
                                value={quoteData.deviceType}
                                onChange={e => setQuoteData({ ...quoteData, deviceType: e.target.value })}
                                required
                            />
                        </div>

                        <div>
                            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>Message</label>
                            <textarea
                                style={{
                                    width: '100%',
                                    padding: '1rem',
                                    borderRadius: '8px',
                                    border: '2px solid var(--border)',
                                    minHeight: '140px',
                                    fontFamily: 'inherit',
                                    fontSize: '1rem',
                                    resize: 'vertical'
                                }}
                                placeholder="Describe the issue or what you'd like a quote for (e.g. screen replacement, battery issue, water damage...)"
                                value={quoteData.message}
                                onChange={e => setQuoteData({ ...quoteData, message: e.target.value })}
                                required
                            />
                        </div>

                        <button
                            type="submit"
                            className="btn btn-primary"
                            style={{ padding: '1rem', marginTop: '0.5rem', fontSize: '1.1rem', opacity: isQuoteSubmitting ? 0.7 : 1 }}
                            disabled={isQuoteSubmitting}
                        >
                            {isQuoteSubmitting ? 'Sending...' : 'Send Quote Enquiry'}
                        </button>
                    </form>
                )}

                {submitError && <p role="alert" style={{ color: '#b91c1c', padding: '1rem' }}>{submitError}</p>}
                {/* ===== Booking Flow ===== */}
                {mode === 'booking' && (
                    <>
                        {/* Progress Indicators */}
                        <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', borderBottom: '1px solid var(--border)', paddingBottom: '1rem' }}>
                            <div style={{ flex: 1, opacity: step === 1 ? 1 : 0.5, fontWeight: step === 1 ? '700' : '400' }}>
                                <span style={{ background: step === 1 ? 'var(--primary)' : 'var(--border)', color: 'white', padding: '2px 8px', borderRadius: '50%', marginRight: '8px' }}>1</span>
                                Select Slot
                            </div>
                            <div style={{ flex: 1, opacity: step === 2 ? 1 : 0.5, fontWeight: step === 2 ? '700' : '400' }}>
                                <span style={{ background: step === 2 ? 'var(--primary)' : 'var(--border)', color: 'white', padding: '2px 8px', borderRadius: '50%', marginRight: '8px' }}>2</span>
                                Details
                            </div>
                        </div>

                        {step === 1 && (
                            <div className="animate-fade-in" style={{ display: 'flex', flexWrap: 'wrap', gap: '2rem', justifyContent: 'center' }}>
                                <div style={{ flex: '1 1 300px', minWidth: '300px' }}>
                                    <h3 style={{ marginBottom: '1rem' }}>Select Date</h3>
                                    <div className="custom-datepicker-wrapper">
                                        <DatePicker
                                            selected={selectedDate}
                                            onChange={(date) => setSelectedDate(date)}
                                            inline
                                            minDate={new Date()}
                                            filterDate={isDateOpen}
                                        />
                                    </div>
                                </div>
                                <div style={{ flex: '1 1 300px', minWidth: '300px' }}>
                                    <h3 style={{ marginBottom: '1rem' }}>Select Time</h3>
                                    {(() => {
                                        const selectedDayName = selectedDate.toLocaleDateString('en-US', { weekday: 'long' });
                                        const dayHours = effectiveSettings?.businessHours?.[selectedDayName];
                                        const isDayClosed = dayHours?.isOpen === false;
                                        if (timeSlots.length === 0) {
                                            return (
                                                <div style={{ color: 'var(--text-muted)', padding: '1rem 0', fontSize: '0.95rem' }}>
                                                    {isDayClosed
                                                        ? `We're closed on ${selectedDayName}s — please pick another day.`
                                                        : 'No available slots for this date. Please try another day.'}
                                                </div>
                                            );
                                        }
                                        return (
                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: '0.5rem', maxHeight: '300px', overflowY: 'auto' }}>
                                                {timeSlots.map(slot => {
                                                    const isBooked = bookedSlots.includes(slot);
                                                    const isSelected = selectedSlot === slot;
                                                    return (
                                                        <button
                                                            key={slot}
                                                            onClick={() => !isBooked && handleSlotSelect(slot)}
                                                            disabled={isBooked}
                                                            style={{
                                                                padding: '0.5rem',
                                                                borderRadius: '6px',
                                                                border: isSelected ? '2px solid var(--primary)' : '1px solid var(--border)',
                                                                background: isBooked ? '#f1f5f9' : isSelected ? 'rgba(37, 99, 235, 0.1)' : 'white',
                                                                color: isBooked ? 'var(--text-muted)' : isSelected ? 'var(--primary)' : 'var(--text-main)',
                                                                cursor: isBooked ? 'not-allowed' : 'pointer',
                                                                opacity: isBooked ? 0.6 : 1,
                                                                fontSize: '0.8rem',
                                                                fontWeight: isSelected ? '700' : '400'
                                                            }}
                                                        >
                                                            {slot}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        );
                                    })()}
                                    <div style={{ marginTop: '2rem', textAlign: 'right' }}>
                                        <button
                                            className="btn btn-primary"
                                            onClick={() => setStep(2)}
                                            disabled={!selectedSlot}
                                            style={{ opacity: !selectedSlot ? 0.5 : 1 }}
                                        >
                                            Next Step →
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {step === 2 && (
                            <form onSubmit={handleSubmit} className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                                <div style={{ background: 'var(--bg-subtle)', padding: '1rem', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div>
                                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>SELECTED SLOT</div>
                                        <div style={{ fontWeight: '700' }}>{selectedDate.toDateString()} at {selectedSlot}</div>
                                    </div>
                                    <button type="button" className="btn glass" onClick={() => setStep(1)} style={{ fontSize: '0.8rem' }}>Change</button>
                                </div>

                                <div>
                                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>Full Name</label>
                                    <input
                                        type="text"
                                        className="input-tracking"
                                        style={{ maxWidth: '100%' }}
                                        placeholder="John Doe"
                                        value={bookingData.customer}
                                        onChange={e => setBookingData({ ...bookingData, customer: e.target.value })}
                                        required
                                    />
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                    <div>
                                        <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>Email Address</label>
                                        <input
                                            type="email"
                                            className="input-tracking"
                                            style={{ maxWidth: '100%' }}
                                            placeholder="john@example.com"
                                            value={bookingData.email}
                                            onChange={e => setBookingData({ ...bookingData, email: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>Phone Number</label>
                                        <input
                                            type="tel"
                                            className="input-tracking"
                                            style={{ maxWidth: '100%' }}
                                            placeholder="07123 456789"
                                            value={bookingData.phone}
                                            onChange={e => setBookingData({ ...bookingData, phone: e.target.value })}
                                            required
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>Device Model</label>
                                    <input
                                        type="text"
                                        className="input-tracking"
                                        style={{ maxWidth: '100%' }}
                                        placeholder="e.g. iPhone 15 Pro Max"
                                        value={bookingData.device}
                                        onChange={e => setBookingData({ ...bookingData, device: e.target.value })}
                                        required
                                    />
                                </div>

                                <div>
                                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>Photo of Damage (Optional)</label>
                                    <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                                        <label className="btn glass" style={{ cursor: 'pointer', padding: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'white' }}>
                                            📸 Take Photo or Upload
                                            <input
                                                type="file"
                                                accept="image/*"
                                                capture="environment"
                                                onChange={handleFileChange}
                                                style={{ display: 'none' }}
                                            />
                                        </label>
                                        {bookingData.photo && <button type="button" className="btn" onClick={() => setBookingData(prev => ({ ...prev, photo: null }))}>Remove photo</button>}
                                        {bookingData.photo && (
                                            <div style={{ width: '60px', height: '60px', borderRadius: '8px', overflow: 'hidden', border: '2px solid var(--primary)' }}>
                                                <img src={bookingData.photo} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div>
                                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>What's the issue?</label>
                                    <textarea
                                        style={{
                                            width: '100%',
                                            padding: '1rem',
                                            borderRadius: '8px',
                                            border: '2px solid var(--border)',
                                            minHeight: '120px',
                                            fontFamily: 'inherit',
                                            fontSize: '1rem'
                                        }}
                                        placeholder="Describe the problem (e.g. Cracked screen, battery drain...)"
                                        value={bookingData.issue}
                                        onChange={e => setBookingData({ ...bookingData, issue: e.target.value })}
                                        required
                                    />
                                </div>

                                <button type="submit" disabled={isSubmitting || photoLoading} className="btn btn-primary" style={{ padding: '1rem', marginTop: '1rem', fontSize: '1.1rem' }}>
                                    {photoLoading ? 'Preparing photo…' : isSubmitting ? 'Saving booking…' : 'Submit booking request'}
                                </button>
                            </form>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

export default BookingView;
