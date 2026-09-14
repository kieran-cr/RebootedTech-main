import { approveBookingOrder, shortenOrderReferences } from '../services/orderReferences.js';
import { exactReference, isLongOrderReference } from '../../shared/references.js';
import { sendOrderMessage } from '../services/messages.js';
import { saveBooking, bookingDayRange } from '../services/bookings.js';
import express from 'express';
const router = express.Router();
import Order from '../models/Order.js';
import User from '../models/User.js';
import BookingRequest from '../models/BookingRequest.js';
import Inventory from '../models/Inventory.js';
import Quote from '../models/Quote.js';
import Settings from '../models/Settings.js';
import jwt from 'jsonwebtoken';
import { verifyToken } from '../middleware/authMiddleware.js';
import Subscription from '../models/Subscription.js';
import Appointment from '../models/Appointment.js';
import webpush from 'web-push';
import CustomerUser from '../models/CustomerUser.js';

// Existing links, cached customer pages and conversations may still use the old ID.
const resolveOldOrderId = async (req, res, next, value, name) => {
    if (!isLongOrderReference(value)) return next();
    try {
        const order = await Order.findOne({ legacyIds: exactReference(value) }).select('id');
        if (order) req.params[name] = order.id;
        next();
    } catch (err) { next(err); }
};
router.param('id', (req, res, next, value) => resolveOldOrderId(req, res, next, value, 'id'));
router.param('orderId', (req, res, next, value) => resolveOldOrderId(req, res, next, value, 'orderId'));
router.post('/admin/shorten-order-references', verifyToken, async (req, res) => {
    try { res.json(await shortenOrderReferences()); }
    catch (err) { res.status(500).json({ message: 'Unable to update repair references. Please refresh to retry.' }); }
});

const publicVapidKey = process.env.VAPID_PUBLIC_KEY;
const privateVapidKey = process.env.VAPID_PRIVATE_KEY;

if (publicVapidKey && privateVapidKey) {
    webpush.setVapidDetails(
        'mailto:support@rebooted.tech',
        publicVapidKey,
        privateVapidKey
    );
}

const WASENDER_API_KEY = process.env.WASENDER_API_KEY;
const WASENDER_API_URL = process.env.WASENDER_API_URL || 'https://wasenderapi.com/api/send-message';
const WASENDER_API_BASE_URL = process.env.WASENDER_API_BASE_URL || 'https://wasenderapi.com';

function getWasenderBaseUrl() {
    try {
        return new URL(process.env.WASENDER_API_URL || WASENDER_API_URL).origin;
    } catch {
        return WASENDER_API_BASE_URL;
    }
}

async function sendWasenderMessage(to, text) {
    if (!WASENDER_API_KEY) {
        throw new Error('WASENDER_API_KEY is not configured');
    }

    const cleaned = to.replace(/[^0-9+]/g, '');
    let normalized = cleaned;
    if (normalized.startsWith('0')) {
        normalized = `+44${normalized.slice(1)}`;
    } else if (normalized.startsWith('44')) {
        normalized = `+${normalized}`;
    }

    const response = await fetch(WASENDER_API_URL, {
        signal: AbortSignal.timeout(5000),
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${WASENDER_API_KEY}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            to: normalized,
            text
        })
    });

    const result = await response.text();
    if (!response.ok) {
        throw Object.assign(new Error(`WasenderApi error: ${response.status} ${result}`), { definitive: response.status >= 400 && response.status < 500 && response.status !== 408 });
    }

    try {
        return JSON.parse(result);
    } catch {
        return { raw: result };
    }
}

async function checkWasenderConnection() {
    if (!WASENDER_API_KEY) {
        throw new Error('WASENDER_API_KEY is not configured');
    }

    const statusUrl = `${getWasenderBaseUrl()}/api/status`;
    const response = await fetch(statusUrl, {
        headers: {
            Authorization: `Bearer ${WASENDER_API_KEY}`
        }
    });

    const resultText = await response.text();
    if (!response.ok) {
        throw new Error(`Wasender status check failed: ${response.status} ${resultText}`);
    }

    try {
        return JSON.parse(resultText);
    } catch {
        return { raw: resultText };
    }
}

router.get('/wasender/test', verifyToken, async (req, res) => {
    try {
        const status = await checkWasenderConnection();
        res.json({ data: status });
    } catch (err) {
        res.status(502).json({ message: err.message });
    }
});

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_key_change_in_prod';

// --- ORDERS ---

// Get all orders (Protected)
router.get('/orders', verifyToken, async (req, res) => {
    const start = Date.now();
    try {
        const dbStart = Date.now();
        const orders = await Order.find()
        .sort({ createdAt: -1 })
        .lean();
        const dbEnd = Date.now();
        res.json({
            data: orders,
            timings: {
                db: dbEnd - dbStart,
                total: Date.now() - start
            }
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Unified search across orders + booking requests (Protected)
router.get('/orders/search', verifyToken, async (req, res) => {
    try {
        const q = (req.query.q || '').trim();
        if (!q) return res.json({ orders: [], bookingRequests: [] });

        const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

        const [matchedOrders, matchedRequests] = await Promise.all([
            Order.find({
                $or: [
                    { customer: regex },
                    { phone: regex },
                    { email: regex },
                    { device: regex },
                    { id: regex },
                    { legacyIds: regex }
                ]
            }).sort({ createdAt: -1 }).lean(),
            BookingRequest.find({
                $or: [
                    { customer: regex },
                    { phone: regex },
                    { email: regex },
                    { device: regex },
                    { id: regex }
                ]
            }).sort({ createdAt: -1 }).lean()
        ]);

        res.json({ orders: matchedOrders, bookingRequests: matchedRequests });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Public Tracking Endpoint
router.get('/orders/track/:query', async (req, res) => {
    const query = req.params.query.toUpperCase().trim();
    try {
        const order = await Order.findOne({
            $or: [
                { id: exactReference(query) },
                { requestId: exactReference(query) },
                { legacyIds: exactReference(query) }
            ]
        }).select('-cost -notifications -internalNotes'); // Exclude sensitive fields

        if (order) {
            res.json(order);
        } else {
            // Check booking requests
            const request = await BookingRequest.findOne({ id: exactReference(query) });
            if (request) {
                res.json({
                    ...request.toObject(),
                    status: 'Pending Approval',
                    price: 0,
                    gallery: []
                });
            } else {
                res.status(404).json({ message: 'Order not found' });
            }
        }
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Create new order (Protected)
router.post('/orders', verifyToken, async (req, res) => {
    const order = new Order(req.body);
    try {
        const previous = await Order.findOne({ legacyIds: req.body.id });
        if (previous) {
            if (previous.customer === req.body.customer && previous.device === req.body.device) return res.json(previous);
            return res.status(409).json({ message: 'This repair reference is already in use.' });
        }
        const newOrder = await order.save();
        res.status(201).json(newOrder);
    } catch (err) {
        if (err.code === 11000) {
            const existing = await Order.findOne({ id: req.body.id, customer: req.body.customer, device: req.body.device });
            if (existing) return res.json(existing);
        }
        res.status(400).json({ message: err.message });
    }
});

// Update order (Protected)
router.patch('/orders/:id', verifyToken, async (req, res) => {
    try {
        const updates = { ...req.body };
        if (updates.status === 'Collected') {
            const existing = await Order.findOne({ id: req.params.id }).select('collectedAt');
            if (existing && !existing.collectedAt) updates.collectedAt = new Date();
        }
        // Record when an order is marked as Fixed
        if (updates.status === 'Fixed') {
            updates.fixedAt = new Date();
        }
        const updatedOrder = await Order.findOneAndUpdate(
            { id: req.params.id },
            { $set: updates },
            { new: true, runValidators: true }
        );
        if (!updatedOrder) return res.status(404).json({ message: 'Repair job not found.' });
        res.json(updatedOrder);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// Delete order (Protected)
router.delete('/orders/:id', verifyToken, async (req, res) => {
    try {
        await Order.findOneAndDelete({ id: req.params.id });
        res.json({ message: 'Order deleted' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Append customer messages on the server; never replace a browser snapshot of history.
router.post('/orders/:id/messages', verifyToken, async (req, res) => {
    try {
        const updated = await sendOrderMessage(req.params.id, req.body, {
            whatsAppConfigured: !!WASENDER_API_KEY,
            sendWhatsApp: sendWasenderMessage,
            sendSMS: async (phone, text, settings) => {
                let to = phone.replace(/[^0-9+]/g, '');
                if (to.startsWith('0')) to = '+44' + to.slice(1);
                const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${settings.twilioSid}/Messages.json`, {
                    method: 'POST', signal: AbortSignal.timeout(10000),
                    headers: { Authorization: 'Basic ' + Buffer.from(`${settings.twilioSid}:${settings.twilioAuthToken}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: new URLSearchParams({ From: settings.twilioNumber, To: to, Body: text })
                });
                if (!response.ok) throw Object.assign(new Error('SMS provider rejected the message'), { definitive: response.status >= 400 && response.status < 500 && response.status !== 408 });
            }
        });
        res.json(updated);
    } catch (err) { res.status(err.status || 500).json({ message: err.message }); }
});

// Mark order notifications as read (Protected)
router.patch('/orders/:id/mark-read', verifyToken, async (req, res) => {
    try {
        const order = await Order.findOne({ id: req.params.id });
        if (!order) {
            return res.status(404).json({ message: 'Order not found' });
        }

        // Use Mongoose array filters for safe and atomic updates
        const updatedOrder = await Order.findOneAndUpdate(
            { id: req.params.id },
            { $set: { "notifications.$[elem].isRead": true } },
            { 
                arrayFilters: [ { "elem.type": "CUSTOMER_REPLY", "elem.isRead": false } ],
                new: true 
            }
        );

        res.json(updatedOrder);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// Add internal note to order (Protected)
router.post('/orders/:id/notes', verifyToken, async (req, res) => {
    try {
        const { text, author } = req.body;
        if (!text || !text.trim()) return res.status(400).json({ message: 'Note text required' });
        const note = { text: text.trim(), author: author || 'Staff', timestamp: new Date().toLocaleString() };
        const updatedOrder = await Order.findOneAndUpdate(
            { id: req.params.id },
            { $push: { internalNotes: note } },
            { new: true }
        );
        if (!updatedOrder) return res.status(404).json({ message: 'Order not found' });
        res.json(updatedOrder);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// Delete internal note from order (Protected)
router.delete('/orders/:id/notes/:noteIndex', verifyToken, async (req, res) => {
    try {
        const order = await Order.findOne({ id: req.params.id });
        if (!order) return res.status(404).json({ message: 'Order not found' });
        const idx = parseInt(req.params.noteIndex, 10);
        const notes = [...(order.internalNotes || [])];
        if (idx < 0 || idx >= notes.length) return res.status(400).json({ message: 'Invalid note index' });
        notes.splice(idx, 1);
        const updatedOrder = await Order.findOneAndUpdate(
            { id: req.params.id },
            { $set: { internalNotes: notes } },
            { new: true, runValidators: true }
        );
        if (!updatedOrder) return res.status(404).json({ message: 'Repair job not found.' });
        res.json(updatedOrder);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// Clear order notifications (Protected)
router.delete('/orders/:id/notifications', verifyToken, async (req, res) => {
    try {
        const updatedOrder = await Order.findOneAndUpdate(
            { id: req.params.id },
            { $set: { notifications: [] } },
            { new: true }
        );

        if (!updatedOrder) {
            return res.status(404).json({ message: 'Order not found' });
        }

        res.json(updatedOrder);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// Get all portal sign-ups (Admin protected)
router.get('/admin/customer-signups', verifyToken, async (req, res) => {
    try {
        const customers = await CustomerUser.find().select('-password').sort({ createdAt: -1 }).lean();
        res.json(customers);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// --- AUTH ---

// Login
router.post('/login', async (req, res) => {
    const { username, password } = req.body;
    try {
        const user = await User.findOne({ username });
        if (!user) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        const token = jwt.sign(
            { id: user._id, username: user.username, role: user.role },
            JWT_SECRET,
            { expiresIn: '12h' }
        );

        res.json({
            success: true,
            token,
            user: { username: user.username, role: user.role, displayName: user.displayName, mustChangePassword: user.mustChangePassword }
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Update password (Protected)
router.patch('/users/:username/password', verifyToken, async (req, res) => {
    const { password } = req.body;
    try {
        // Fetch the user first
        const user = await User.findOne({ username: req.params.username });
        if (user) {
            user.password = password;
            user.mustChangePassword = false;
            // This will trigger the pre-save hook in User model to hash the password
            await user.save();
            res.json({ success: true });
        } else {
            res.status(404).json({ message: 'User not found' });
        }
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// --- BOOKING REQUESTS ---

// Booking requests usually need to be viewed by admin (Protected)
router.get('/booking-requests', verifyToken, async (req, res) => {
    const start = Date.now();
    try {
        const dbStart = Date.now();
        const requests = await BookingRequest.find().sort({ createdAt: -1 });
        const dbEnd = Date.now();
        res.json({
            data: requests,
            timings: {
                db: dbEnd - dbStart,
                total: Date.now() - start
            }
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.post('/booking-requests', async (req, res) => {
    try {
        const saved = await saveBooking(req.body, { BookingRequest, Appointment });
        // --- Send customer confirmation message ---
        if (saved.phone) {
            try {
                const settings = await Settings.findOne();
                const dateStr = saved.appointmentDate ? new Date(saved.appointmentDate).toDateString() : '';
                const timeStr = saved.appointmentSlot || '';
                const siteUrl = process.env.APP_URL || 'https://rebooted-repairs.co.uk';
                let addressBlock;
                if (settings?.companyAddress) {
                    const parts = settings.companyAddress.split(',').map(p => p.trim()).filter(Boolean);
                    addressBlock = ['DROP-OFF LOCATION', ...parts].join('\n');
                } else {
                    addressBlock = 'DROP-OFF LOCATION\nSuite 122 MK Business Centre,\nMilton Keynes MK14 6GD';
                }

                const message = `Hi ${saved.customer}, your booking has been received! Device: ${saved.device}. Drop-off: ${dateStr} at ${timeStr}.\n${addressBlock}\nRequest ID: ${saved.id}.\n\nPlease reply back CONFIRM to confirm your appointment.\n\nTrack your repair & message us online: ${siteUrl}/portal - See you soon! ${settings?.companyName || ''}`;

                if (WASENDER_API_KEY) {
                    await sendWasenderMessage(saved.phone, message);
                    console.log('WhatsApp confirmation sent via WasenderApi.');
                } else if (settings && settings.twilioSid && settings.twilioAuthToken && settings.twilioNumber) {
                    let toPhone = saved.phone.replace(/\s+/g, '');
                    if (toPhone.startsWith('07')) {
                        toPhone = toPhone.replace(/^0/, '+44');
                    }

                    console.log(`Sending confirmation SMS to ${toPhone}...`);

                    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${settings.twilioSid}/Messages.json`, {
                        method: 'POST',
                        signal: AbortSignal.timeout(5000),
                        headers: {
                            'Authorization': 'Basic ' + Buffer.from(`${settings.twilioSid}:${settings.twilioAuthToken}`).toString('base64'),
                            'Content-Type': 'application/x-www-form-urlencoded'
                        },
                        body: new URLSearchParams({
                            From: settings.twilioNumber,
                            To: toPhone,
                            Body: message
                        })
                    });

                    if (!response.ok) {
                        const errText = await response.text();
                        console.error('Failed to send confirmations SMS:', errText);
                    } else {
                        console.log('Confirmation SMS sent successfully.');
                    }
                } else {
                    console.warn('No WasenderApi key or Twilio credentials configured for booking confirmation message.');
                }
            } catch (smsErr) {
                console.error('Error in booking confirmation messaging:', smsErr);
            }
        }
        // -----------------------------

        res.status(201).json(saved);
    } catch (err) {
        res.status(err.status || 400).json({ message: err.message });
    }
});

router.post('/booking-requests/:id/approve', verifyToken, async (req, res) => {
    try {
        const request = await BookingRequest.findOne({ id: req.params.id });
        if (!request) {
            const existing = await Order.findOne({ requestId: req.params.id });
            return existing ? res.json(existing) : res.status(404).json({ message: 'Booking request not found.' });
        }
        const order = await approveBookingOrder(request);
        if (request.appointmentDate && request.appointmentSlot) {
            await Appointment.findOneAndUpdate({ requestId: request.id }, { $setOnInsert: {
                customerName: request.customer, contact: request.phone || request.email || 'Not supplied',
                date: request.appointmentDate, timeSlot: request.appointmentSlot, serviceType: 'Repair drop-off'
            } }, { upsert: true, new: true, runValidators: true });
        }
        await BookingRequest.deleteOne({ id: request.id });
        res.json(order);
    } catch (err) { res.status(400).json({ message: err.message }); }
});

router.delete('/booking-requests/:id', verifyToken, async (req, res) => {
    try {
        await BookingRequest.findOneAndDelete({ id: req.params.id });
        res.json({ message: 'Request deleted' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Send a custom WhatsApp message via WasenderApi (Protected)
router.post('/wasender/send', verifyToken, async (req, res) => {
    try {
        const { phone, text } = req.body;
        if (!phone || !text) {
            return res.status(400).json({ message: 'phone and text are required' });
        }
        if (!WASENDER_API_KEY) {
            return res.status(500).json({ message: 'Wasender API key is not configured' });
        }

        const result = await sendWasenderMessage(phone, text);
        res.json({ success: true, result });
    } catch (err) {
        console.error('Wasender send error:', err);
        res.status(500).json({ message: err.message });
    }
});

// --- QUOTES ---

// Get all quotes (Protected)
router.get('/quotes', verifyToken, async (req, res) => {
    const start = Date.now();
    try {
        const dbStart = Date.now();
        const quotes = await Quote.find().sort({ createdAt: -1 });
        const dbEnd = Date.now();
        res.json({
            data: quotes,
            timings: {
                db: dbEnd - dbStart,
                total: Date.now() - start
            }
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Create a new quote enquiry (Public)
router.post('/quotes', async (req, res) => {
    try {
        const body = req.body;
        if (!body.id) {
            body.id = `QT${Math.floor(Math.random() * 900) + 100}`;
        }
        const quote = new Quote(body);
        const saved = await quote.save();
        res.status(201).json(saved);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// Delete a quote (Protected)
router.delete('/quotes/:id', verifyToken, async (req, res) => {
    try {
        await Quote.findOneAndDelete({ id: req.params.id });
        res.json({ message: 'Quote deleted' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// --- INVENTORY ---

router.get('/inventory', async (req, res) => {
    const start = Date.now();
    try {
        const dbStart = Date.now();
        const items = await Inventory.find();
        const dbEnd = Date.now();
        res.json({
            data: items,
            timings: {
                db: dbEnd - dbStart,
                total: Date.now() - start
            }
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.post('/inventory', verifyToken, async (req, res) => {
    const item = new Inventory(req.body);
    try {
        const saved = await item.save();
        res.status(201).json(saved);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

router.patch('/inventory/:id', verifyToken, async (req, res) => {
    try {
        const updated = await Inventory.findOneAndUpdate({ id: req.params.id }, req.body, { new: true });
        res.json(updated);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

router.delete('/inventory/:id', verifyToken, async (req, res) => {
    try {
        await Inventory.findOneAndDelete({ id: req.params.id });
        res.json({ message: 'Item deleted' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// --- USERS ---

router.patch('/users/:username', verifyToken, async (req, res) => {
    if (req.user.username !== req.params.username) return res.status(403).json({ message: 'You can only update your own profile.' });
    try {
        const displayName = String(req.body.displayName || '').trim();
        if (!displayName) return res.status(400).json({ message: 'Display name is required.' });
        const user = await User.findOneAndUpdate({ username: req.params.username }, { $set: { displayName } }, { new: true, runValidators: true }).select('-password');
        if (!user) return res.status(404).json({ message: 'User not found.' });
        res.json(user);
    } catch (err) { res.status(400).json({ message: err.message }); }
});

// --- SETTINGS ---

// Public endpoint — only exposes non-sensitive fields needed by the booking page
router.get('/settings/public', async (req, res) => {
    try {
        let settings = await Settings.findOne();
        if (!settings) settings = new Settings({});
        res.json({
            businessHours: settings.businessHours,
            companyName: settings.companyName
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.get('/settings', verifyToken, async (req, res) => {
    const start = Date.now();
    try {
        const dbStart = Date.now();
        let settings = await Settings.findOne();
        const dbEnd = Date.now();
        if (!settings) {
            settings = new Settings({});
            await settings.save();
        }
        const settingsObj = settings.toObject ? settings.toObject() : settings;
        res.json({
            data: {
                ...settingsObj,
                wasenderConfigured: !!process.env.WASENDER_API_KEY
            },
            timings: {
                db: dbEnd - dbStart,
                total: Date.now() - start
            }
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.patch('/settings', verifyToken, async (req, res) => {
    try {
        let settings = await Settings.findOne();
        if (!settings) {
            settings = new Settings(req.body);
            await settings.save();
        } else {
            settings = await Settings.findOneAndUpdate({}, req.body, { new: true });
        }
        res.json(settings);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// --- APPOINTMENTS ---

// Get appointments (Public for checking availability, but maybe restricted detail?)
// For now, public to fetch booked slots for the calendar
router.get('/appointments', (req, res, next) => req.headers.authorization ? verifyToken(req, res, next) : next(), async (req, res) => {
    try {
        const { date } = req.query;
        let query = { status: { $ne: 'Cancelled' } };
        if (date) {
            // Match specific date (ignoring time)
            const { start, end } = bookingDayRange(date);
            query.date = { $gte: start, $lt: end };
        }
        const appointments = await Appointment.find(query).sort({ date: 1, timeSlot: 1 });
        const bookings = await BookingRequest.find({ appointmentDate: query.date || { $exists: true }, appointmentSlot: { $ne: null } });
        const linked = new Set(appointments.map(a => a.requestId).filter(Boolean));
        const derived = bookings.filter(b => !linked.has(b.id)).map(b => ({
            _id: b._id, id: b.id, requestId: b.id, customerName: b.customer,
            contact: b.phone || b.email, date: b.appointmentDate, timeSlot: b.appointmentSlot,
            serviceType: 'Repair drop-off', status: 'Pending review', notes: `${b.device}: ${b.issue || ''}`, bookingRequest: true
        }));
        const all = [...appointments, ...derived].sort((a, b) => new Date(a.date) - new Date(b.date) || a.timeSlot.localeCompare(b.timeSlot));
        res.json(req.user ? all : all.map(a => ({ date: a.date, timeSlot: a.timeSlot })));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.post('/appointments', (req, res, next) => req.body.serviceType === 'BLOCKED' ? verifyToken(req, res, next) : next(), async (req, res) => {
    try {
        const { date, timeSlot, serviceType } = req.body;
        if (serviceType === 'repair_dropoff') {
            const booking = req.body.requestId && await BookingRequest.findOne({ id: req.body.requestId });
            if (!booking) return res.status(400).json({ message: 'Save the repair request before booking a drop-off.' });
            return res.status(200).json({ requestId: booking.id, date: booking.appointmentDate, timeSlot: booking.appointmentSlot });
        }
        if (!date || !Number.isFinite(new Date(date).getTime()) || !timeSlot) return res.status(400).json({ message: 'A valid date and time slot are required.' });


        // Basic double-booking check
        const { start: startOfDay, end: endOfDay } = bookingDayRange(date);

        const existing = await Appointment.findOne({
            date: { $gte: startOfDay, $lt: endOfDay },
            timeSlot: timeSlot,
            status: { $ne: 'Cancelled' }
        });

        const pending = await BookingRequest.findOne({ appointmentDate: { $gte: startOfDay, $lt: endOfDay }, appointmentSlot: timeSlot });
        if (pending) return res.status(409).json({ message: 'This slot has an incoming repair booking.' });
        if (existing) {
            return res.status(409).json({ message: 'Slot already booked' });
        }

        // Fill defaults for blocked slots
        const appData = { ...req.body };
        if (serviceType === 'BLOCKED') {
            appData.customerName = appData.customerName || 'Admin Block';
            appData.contact = appData.contact || 'N/A';
            appData.status = 'BLOCKED';
        }

        const appointment = new Appointment(appData);
        const saved = await appointment.save();

        if (saved.contact && WASENDER_API_KEY) {
            try {
                const settings = await Settings.findOne();
                const dateStr = saved.date ? new Date(saved.date).toDateString() : '';
                const ref = saved.requestId || saved.id || saved._id?.toString();
                const message = `Hi ${saved.customerName}, your appointment is confirmed for ${dateStr} at ${saved.timeSlot}. Service: ${saved.serviceType}. Booking Ref: ${ref}. If you need to reschedule, reply here or visit ${process.env.APP_URL || 'https://rebooted-repairs.co.uk'}/portal.`;
                await sendWasenderMessage(saved.contact, message);
                console.log('Appointment WhatsApp confirmation sent via WasenderApi.');
            } catch (err) {
                console.error('Failed to send appointment WhatsApp confirmation:', err);
            }
        }

        res.status(201).json(saved);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

router.delete('/appointments/:id', verifyToken, async (req, res) => {
    try {
        await Appointment.findByIdAndDelete(req.params.id);
        res.json({ message: 'Appointment deleted' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// --- WEBHOOKS ---

router.post('/webhooks/twilio', async (req, res) => {
    const { From, Body } = req.body;
    try {
        // Clean phone number (remove +44 if present to match DB format)
        const cleanFrom = From.replace('+44', '0');

        // Find order by phone number
        const order = await Order.findOne({ phone: { $regex: cleanFrom } });

        if (order) {
            await Order.findOneAndUpdate(
                { id: order.id },
                {
                    $push: { notifications: { type: 'CUSTOMER_REPLY', text: Body, timestamp: new Date().toISOString(), isRead: false } },
                    $set: { hideFromChat: false, chatStatus: 'Open' }
                }
            );
        }

        // Return valid TwiML
        res.type('text/xml').send('<Response/>');
    } catch (err) {
        console.error("Webhook error:", err);
        res.type('text/xml').send('<Response/>');
    }
});

function normalizePhoneDigits(phone) {
    return String(phone || '').replace(/[^0-9]/g, '');
}

function findNestedValue(obj, keyPatterns) {
    if (!obj || typeof obj !== 'object') return null;
    for (const key of Object.keys(obj)) {
        const value = obj[key];
        if (keyPatterns.some(pattern => key.toLowerCase().includes(pattern))) {
            if (typeof value === 'string' && value.trim()) return value.trim();
            if (typeof value === 'number') return String(value);
        }
    }
    for (const value of Object.values(obj)) {
        if (typeof value === 'object' && value !== null) {
            const nested = findNestedValue(value, keyPatterns);
            if (nested) return nested;
        }
    }
    return null;
}

async function findOrderByPhone(phone) {
    const digits = normalizePhoneDigits(phone);
    if (!digits) return null;
    const orders = await Order.find({ phone: { $exists: true, $ne: null } });
    return orders.find(order => {
        const orderDigits = normalizePhoneDigits(order.phone);
        if (!orderDigits) return false;
        
        if (orderDigits === digits || orderDigits.endsWith(digits) || digits.endsWith(orderDigits)) {
            return true;
        }

        // Handle UK/International code mismatches (07123... vs 447123...) by comparing last 10 digits
        if (orderDigits.length >= 10 && digits.length >= 10) {
            return orderDigits.slice(-10) === digits.slice(-10);
        }
        
        if (orderDigits.length >= 9 && digits.length >= 9) {
            return orderDigits.slice(-9) === digits.slice(-9);
        }

        return false;
    });
}

router.post('/webhooks/wasender', async (req, res) => {
    try {
        const payload = req.body || {};
        
        // If it's a Wasender event but NOT an incoming message, ignore it
        // This prevents delivery receipts (messages.update) from being logged as messages
        if (payload.event && payload.event !== 'messages.received' && payload.event !== 'messages.upsert') {
            return res.status(200).json({ success: true, message: 'Ignored non-message event' });
        }
        
        let rawPhone = null;
        let messageText = null;

        // Extract based on WasenderApi docs format
        if (payload.event === 'messages.received' || payload.event === 'messages.upsert') {
            const msgs = payload.data?.messages;
            if (msgs) {
                const key = msgs.key || {};
                
                // Ignore outgoing messages sent from the device
                if (key.fromMe) {
                    return res.status(200).json({ success: true, message: 'Ignored outgoing message' });
                }
                
                rawPhone = key.cleanedParticipantPn || key.cleanedSenderPn || key.senderPn || key.remoteJid;
                messageText = msgs.messageBody;
            }
        }

        // Fallback to recursive heuristic if not found
        if (!rawPhone) {
            rawPhone = findNestedValue(payload, ['from', 'sender', 'phone', 'waid', 'senderid', 'from_number', 'sender_number']);
        }
        if (!messageText) {
            messageText = findNestedValue(payload, ['body', 'text', 'message', 'content', 'message_text', 'msg', 'caption']);
        }

        if (!rawPhone || !messageText) {
            console.warn('Wasender webhook: missing phone or message', { rawPhone, messageText, payload });
            return res.status(200).json({ success: false, message: 'Missing phone or message in Wasender webhook payload' });
        }

        const fromPhone = String(rawPhone).replace(/^whatsapp:/i, '').trim();
        const order = await findOrderByPhone(fromPhone);
        if (!order) {
            console.warn('Wasender webhook: no matching order for', fromPhone);
            return res.status(200).json({ success: false, message: 'Order not found for phone' });
        }

        const notification = {
            type: 'CUSTOMER_REPLY',
            text: String(messageText).trim(),
            timestamp: new Date().toISOString(),
            isRead: false
        };

        await Order.findOneAndUpdate(
            { id: order.id },
            { $push: { notifications: notification }, $set: { hideFromChat: false, chatStatus: 'Open' } },
            { new: true }
        );

        res.json({ success: true });
    } catch (err) {
        console.error('Error processing Wasender webhook:', err);
        res.status(200).json({ success: false, message: err.message });
    }
});

// --- PUSH NOTIFICATIONS ---

router.post('/subscribe', async (req, res) => {
    const subscription = req.body;
    const { orderId } = subscription; // Expect orderId to be passed in body along with subscription object

    // Check if subscription object is valid (has endpoint)
    if (!subscription.endpoint) {
        return res.status(400).json({ message: 'Invalid subscription object' });
    }

    try {
        // Save subscription
        const newSub = new Subscription({
            orderId: orderId,
            endpoint: subscription.endpoint,
            keys: subscription.keys
        });
        await newSub.save();
        res.status(201).json({ message: 'Subscribed successfully' });
    } catch (err) {
        console.error("Subscription error:", err);
        res.status(500).json({ message: err.message });
    }
});

router.post('/notify/:orderId', verifyToken, async (req, res) => {
    const { orderId } = req.params;
    const notificationPayload = JSON.stringify({
        title: 'Repair Update',
        body: req.body.message || 'Your device status has changed!',
        icon: '/pwa-192x192.png' // Ensure this exists or use a default
    });

    try {
        const order = await Order.findOne({ id: orderId }).select('legacyIds');
        const subscriptions = await Subscription.find({ orderId: { $in: [orderId, ...(order?.legacyIds || [])] } });
        if (subscriptions.length === 0) {
            return res.json({ message: 'No subscriptions found for this order', count: 0 });
        }

        const promises = subscriptions.map(sub => {
            const pushSubscription = {
                endpoint: sub.endpoint,
                keys: sub.keys
            };
            return webpush.sendNotification(pushSubscription, notificationPayload)
                .catch(err => {
                    if (err.statusCode === 410) {
                        // Expired/Unsubscribed, delete from DB
                        return Subscription.findByIdAndDelete(sub._id);
                    }
                    console.error("Error sending push:", err);
                });
        });

        await Promise.all(promises);
        res.json({ success: true, count: subscriptions.length });
    } catch (err) {
        console.error("Notify error:", err);
        res.status(500).json({ message: err.message });
    }
});

// ─────────────────────────────────────────────────────────
// CUSTOMER PORTAL
// ─────────────────────────────────────────────────────────

const verifyCustomerToken = (req, res, next) => {
    const token = req.headers['authorization']?.split(' ')[1];
    if (!token) return res.status(403).json({ message: 'No token provided' });
    jwt.verify(token, JWT_SECRET, (err, decoded) => {
        if (err) return res.status(401).json({ message: 'Unauthorized' });
        if (decoded.role !== 'customer') return res.status(403).json({ message: 'Not a customer account' });
        req.customer = decoded;
        next();
    });
};

// Register
router.post('/customer/register', async (req, res) => {
    try {
        const { name, email, phone, password } = req.body;
        if (!name?.trim() || !email?.trim() || !password)
            return res.status(400).json({ message: 'Name, email and password are required' });
        if (password.length < 8)
            return res.status(400).json({ message: 'Password must be at least 8 characters' });
        const existing = await CustomerUser.findOne({ email: email.toLowerCase().trim() });
        if (existing)
            return res.status(409).json({ message: 'An account with this email already exists' });
        const user = new CustomerUser({
            name: name.trim(),
            email: email.toLowerCase().trim(),
            phone: phone?.trim() || '',
            password,
        });
        await user.save();
        const token = jwt.sign({ id: user._id, email: user.email, role: 'customer' }, JWT_SECRET, { expiresIn: '7d' });
        res.status(201).json({ token, customer: { id: user._id, name: user.name, email: user.email, phone: user.phone } });
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// Login
router.post('/customer/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password)
            return res.status(400).json({ message: 'Email and password required' });
        const user = await CustomerUser.findOne({ email: email.toLowerCase().trim() });
        if (!user)
            return res.status(401).json({ message: 'Invalid email or password' });
        const valid = await user.comparePassword(password);
        if (!valid)
            return res.status(401).json({ message: 'Invalid email or password' });
        const token = jwt.sign({ id: user._id, email: user.email, role: 'customer' }, JWT_SECRET, { expiresIn: '7d' });
        res.json({ token, customer: { id: user._id, name: user.name, email: user.email, phone: user.phone } });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Get own profile
router.get('/customer/me', verifyCustomerToken, async (req, res) => {
    try {
        const user = await CustomerUser.findById(req.customer.id).select('-password');
        if (!user) return res.status(404).json({ message: 'Account not found' });
        res.json({ id: user._id, name: user.name, email: user.email, phone: user.phone });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Update profile
router.patch('/customer/me', verifyCustomerToken, async (req, res) => {
    try {
        const { name, phone } = req.body;
        const updates = {};
        if (name?.trim()) updates.name = name.trim();
        if (phone !== undefined) updates.phone = phone.trim();
        const user = await CustomerUser.findByIdAndUpdate(req.customer.id, { $set: updates }, { new: true }).select('-password');
        if (!user) return res.status(404).json({ message: 'Account not found' });
        res.json({ id: user._id, name: user.name, email: user.email, phone: user.phone });
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// Change password
router.patch('/customer/me/password', verifyCustomerToken, async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        if (!currentPassword || !newPassword)
            return res.status(400).json({ message: 'Current and new password required' });
        if (newPassword.length < 8)
            return res.status(400).json({ message: 'New password must be at least 8 characters' });
        const user = await CustomerUser.findById(req.customer.id);
        if (!user) return res.status(404).json({ message: 'Account not found' });
        const valid = await user.comparePassword(currentPassword);
        if (!valid) return res.status(401).json({ message: 'Current password is incorrect' });
        user.password = newPassword;
        await user.save();
        res.json({ message: 'Password updated' });
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// Get customer's jobs (orders matched by email)
router.get('/customer/jobs', verifyCustomerToken, async (req, res) => {
    try {
        const orders = await Order.find({ email: req.customer.email }).select('-internalNotes -cost').sort({ createdAt: -1 }).lean();
        res.json(orders);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Get customer's booking requests
router.get('/customer/requests', verifyCustomerToken, async (req, res) => {
    try {
        const reqs = await BookingRequest.find({ email: req.customer.email }).sort({ createdAt: -1 }).lean();
        res.json(reqs);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Create booking request (customer auth)
router.post('/customer/bookings', verifyCustomerToken, async (req, res) => {
    try {
        const saved = await saveBooking({ ...req.body, email: req.customer.email }, { BookingRequest, Appointment });
        res.status(201).json(saved);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// Customer reply on a job
router.post('/customer/jobs/:id/reply', verifyCustomerToken, async (req, res) => {
    try {
        const { message } = req.body;
        if (!message?.trim()) return res.status(400).json({ message: 'Message required' });
        const order = await Order.findOne({ id: req.params.id, email: req.customer.email });
        if (!order) return res.status(404).json({ message: 'Job not found' });
        const notification = {
            type: 'CUSTOMER_REPLY',
            text: message.trim(),
            timestamp: new Date().toISOString(),
            isRead: false,
        };
        const updated = await Order.findOneAndUpdate(
            { id: req.params.id },
            { $push: { notifications: notification }, $set: { hideFromChat: false, chatStatus: 'Open' } },
            { new: true }
        );
        const visible = updated.toObject();
        delete visible.internalNotes; delete visible.cost;
        res.json(visible);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// Submit quote enquiry (customer auth)
router.post('/customer/quote', verifyCustomerToken, async (req, res) => {
    try {
        const quote = new Quote({
            id: `QT${Math.floor(Math.random() * 90000) + 10000}`,
            name: req.body.name,
            email: req.customer.email,
            phone: req.body.phone || '',
            deviceType: req.body.deviceType,
            message: req.body.message,
        });
        const saved = await quote.save();
        res.status(201).json(saved);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

export default router;
