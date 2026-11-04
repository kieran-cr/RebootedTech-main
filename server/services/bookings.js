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

// Booking requests are the source of truth for repair drop-offs. Calendar entries
// are derived from these records, so a second browser request cannot lose the job.
export async function saveBooking(body, { BookingRequest, Appointment }) {
    const data = prepareBooking(body);
    await BookingRequest.init();
    const previous = await BookingRequest.findOne({ id: data.id });
    if (previous) {
        if (previous.email !== data.email || previous.customer !== data.customer || previous.device !== data.device) throw new Error('Booking reference already used. Please start a new booking.');
        return previous;
    }
    if (data.slotKey) {
        const { start, end } = bookingDayRange(data.appointmentDate);
        const existing = await Appointment.findOne({ date: { $gte: start, $lt: end }, timeSlot: data.appointmentSlot, status: { $ne: 'Cancelled' } });
        const legacy = await BookingRequest.findOne({ appointmentDate: { $gte: start, $lt: end }, appointmentSlot: data.appointmentSlot, status: { $nin: ['Approved', 'Declined'] } });
        if (legacy?.id === data.id) return legacy;
        if (existing || legacy) throw Object.assign(new Error('That slot is already booked. Please choose another time.'), { status: 409 });
    }
    try { return await new BookingRequest(data).save(); }
    catch (error) {
        if (error.code === 11000) {
            const retry = await BookingRequest.findOne({ id: data.id, email: data.email, customer: data.customer, device: data.device });
            if (retry) return retry;
            throw Object.assign(new Error('That slot is already booked. Please choose another time.'), { status: 409 });
        }
        throw error;
    }
}
