// Read-only diagnostic: run against the intended database explicitly.
import 'dotenv/config';
import mongoose from 'mongoose';
import Appointment from '../models/Appointment.js';
import BookingRequest from '../models/BookingRequest.js';
import Order from '../models/Order.js';
if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI to the database you want to audit.');
try {
    await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false });
    const since = new Date(Date.now() - 14 * 86400000);
    const [appointments, bookings, orders] = await Promise.all([
        Appointment.find({ createdAt: { $gte: since }, serviceType: { $ne: 'BLOCKED' } }).lean(),
        BookingRequest.find().select('id customer device appointmentDate appointmentSlot').lean(),
        Order.find().select('id requestId').lean()
    ]);
    const known = new Set([...bookings.map(b => b.id), ...orders.map(o => o.requestId).filter(Boolean)]);
    console.log(JSON.stringify({ since, pendingBookings: bookings.length,
        appointmentsNeedingReview: appointments.filter(a => !a.requestId || !known.has(a.requestId)).map(a => ({ id: a.id, requestId: a.requestId, customer: a.customerName, date: a.date, timeSlot: a.timeSlot, notes: a.notes })),
        requestsAlsoLinkedToJobs: bookings.filter(b => orders.some(o => o.requestId === b.id)).map(b => b.id)
    }, null, 2));
} finally { await mongoose.disconnect(); }
