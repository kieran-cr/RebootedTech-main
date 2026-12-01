import { retryCheckout } from './connectionPool.js';
import mongoose from 'mongoose';
import Appointment from '../models/Appointment.js';
import BookingRequest from '../models/BookingRequest.js';
import { shortReference } from '../../shared/references.js';

export function londonDay(value) {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) throw new Error('Select a valid appointment date.');
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export function bookingDayRange(value) {
    const day = londonDay(value);
    const localMidnight = (dayString) => {
        const utc = new Date(`${dayString}T00:00:00Z`);
        // At UK midnight DST is the same as at the corresponding UTC midnight.
        const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hourCycle: 'h23' }).format(utc));
        return new Date(utc.getTime() - hour * 3600000);
    };
    const next = new Date(`${day}T12:00:00Z`); next.setUTCDate(next.getUTCDate() + 1);
    return { start: localMidnight(day), end: localMidnight(next.toISOString().slice(0, 10)) };
}

export function prepareBooking(body) {
    const customer = String(body.customer || '').trim();
    const device = String(body.device || '').trim();
    if (!customer || !device) throw new Error('Customer name and device are required.');
    const data = { ...body, customer, device, email: String(body.email || '').trim().toLowerCase(), id: body.id || shortReference('REQ') };
    delete data.slotKey;
    delete data.decision;
    delete data.receiptIssue;
    delete data.bookingNotification;
    delete data.contactedElsewhere;
    delete data.alternative;
    data.status = 'Pending';
    if (body.appointmentDate || body.appointmentSlot) {
        const date = new Date(body.appointmentDate);
        if (!body.appointmentDate || !Number.isFinite(date.getTime()) || !body.appointmentSlot) throw new Error('Select a valid appointment date and time.');
        const day = londonDay(date);
        data.appointmentDate = new Date(`${day}T12:00:00Z`);
        data.slotKey = `${day}:${body.appointmentSlot}`;
    }
    return data;
}

// Both collections use the same document to serialize writes for a London slot.
// Occupancy still comes from the original booking and appointment records,
// including records created before these locks existed.
const SlotLock = mongoose.model('SlotLock', new mongoose.Schema({
    _id: String,
    revision: Number
}));

export async function withSlotWrite(date, slot, write) {
    const key = londonDay(date) + ':' + slot;
    // Ensure the lock exists before taking a transaction snapshot.
    try {
        await SlotLock.updateOne({ _id: key }, { $setOnInsert: { revision: 0 } }, { upsert: true });
    } catch (err) {
        if (err.code !== 11000) throw err;
    }
    return mongoose.connection.transaction(async session => {
        await SlotLock.updateOne({ _id: key }, { $inc: { revision: 1 } }, { session });
        return write(session);
    });
}

export async function assertSlotAvailable(date, slot, session) {
    const { start, end } = bookingDayRange(date);
    const range = { $gte: start, $lt: end };
    const occupied = await Appointment.exists({ date: range, timeSlot: slot, status: { $ne: 'Cancelled' } }).session(session)
        || await BookingRequest.exists({ appointmentDate: range, appointmentSlot: slot, status: { $nin: ['Approved', 'Declined'] } }).session(session);
    if (occupied) throw Object.assign(new Error('That slot is already booked. Please choose another time.'), { status: 409 });
}

function verifyRetry(previous, data) {
    const fields = ['customer', 'email', 'device', 'phone', 'issue', 'photo', 'appointmentSlot'];
    const day = value => value ? londonDay(value) : '';
    if (fields.some(key => (previous[key] || '') !== (data[key] || ''))
        || (previous.priority || 'Normal') !== (data.priority || 'Normal')
        || day(previous.appointmentDate) !== day(data.appointmentDate)) {
        throw Object.assign(new Error('This reference already belongs to a saved booking with different details. Check your original booking before requesting a change.'), { status: 409 });
    }
    return previous;
}

export async function saveBooking(body) {
    const data = prepareBooking(body);
    return retryCheckout(() => persistBooking(data));
}

async function persistBooking(data) {
    await BookingRequest.init();
    const save = async session => {
        const previous = await BookingRequest.findOne({ id: data.id }).session(session);
        if (previous) return verifyRetry(previous, data);
        if (data.slotKey) await assertSlotAvailable(data.appointmentDate, data.appointmentSlot, session);
        return new BookingRequest(data).save({ session });
    };
    try {
        return data.slotKey ? await withSlotWrite(data.appointmentDate, data.appointmentSlot, save) : await save(null);
    } catch (err) {
        if (err.code !== 11000) throw err;
        const previous = await BookingRequest.findOne({ id: data.id });
        if (previous) return verifyRetry(previous, data);
        throw Object.assign(new Error('That slot is already booked. Please choose another time.'), { status: 409 });
    }
}
