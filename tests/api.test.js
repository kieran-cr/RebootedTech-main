import { wasenderFailure } from '../server/services/wasender.js';
import { sendOrderMessage } from '../server/services/messages.js';
import MessageDispatch from '../server/models/MessageDispatch.js';
import Settings from '../server/models/Settings.js';
import { before, after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import express from 'express';
import jwt from 'jsonwebtoken';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import router from '../server/routes/api.js';
import BookingRequest from '../server/models/BookingRequest.js';
import Appointment from '../server/models/Appointment.js';
import Order from '../server/models/Order.js';
import { prepareBooking } from '../server/services/bookings.js';
import { checkedFetch } from '../src/lib/api.js';
let mongo, server, base, app;
const staff = jwt.sign({ username: 'tester', role: 'admin' }, 'dev_secret_key_change_in_prod');
const customer = jwt.sign({ email: 'customer@example.com', role: 'customer' }, 'dev_secret_key_change_in_prod');
const booking = { id: 'REQ-TEST', customer: 'Test Customer', email: 'customer@example.com', device: 'iPhone 15', issue: 'Broken screen', appointmentDate: '2026-10-12T10:00:00.000Z', appointmentSlot: '11:00 AM' };
const call = (path, body, token = staff, method = body ? 'POST' : 'GET') => fetch(`${base}${path}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
before(async () => {
    mongo = await MongoMemoryReplSet.create();
    await mongoose.connect(mongo.getUri());
    await Promise.all([BookingRequest.init(), Appointment.init(), Order.init()]);
    app = express(); app.use(express.json()); app.use('/api', router);
    server = app.listen(0); base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => { await new Promise(resolve => server?.close(resolve)); await mongoose.disconnect(); await mongo?.stop(); });
beforeEach(async () => { await Promise.all([BookingRequest.deleteMany({}), Appointment.deleteMany({}), Order.deleteMany({}), MessageDispatch.deleteMany({}), Settings.deleteMany({})]); });
test('public booking appears in incoming requests and calendar without a second write', async () => {
    assert.equal((await call('/booking-requests', booking, null)).status, 201);
    const list = await (await call('/booking-requests')).json(); assert.equal(list.data[0].id, booking.id);
    const calendar = await (await call('/appointments')).json(); assert.equal(calendar[0].requestId, booking.id);
    const slots = await (await call('/appointments', null, null)).json(); assert.deepEqual(Object.keys(slots[0]).sort(), ['date','timeSlot']);
});
test('invalid public request cannot create a legacy orphan appointment', async () => {
    assert.equal((await call('/booking-requests', { ...booking, customer: '' }, null)).status, 400);
    assert.equal((await call('/appointments', { customerName: 'Test', contact: 'test', date: booking.appointmentDate, timeSlot: booking.appointmentSlot, serviceType: 'repair_dropoff' }, null)).status, 400);
    assert.equal(await Appointment.countDocuments(), 0);
});
test('concurrent retries create one request; occupied slots reject other bookings', async () => {
    const responses = await Promise.all([call('/booking-requests', booking, null), call('/booking-requests', booking, null)]);
    assert.ok(responses.every(r => r.status === 201)); assert.equal(await BookingRequest.countDocuments(), 1);
    assert.equal((await call('/booking-requests', { ...booking, id: 'REQ-OTHER' }, null)).status, 409);
});
test('approval retry preserves exactly one order and scheduled drop-off', async () => {
    await call('/booking-requests', booking, null);
    assert.equal((await call(`/booking-requests/${booking.id}/approve`, {})).status, 200);
    assert.equal((await call(`/booking-requests/${booking.id}/approve`, {})).status, 200);
    assert.equal(await Order.countDocuments(), 1); assert.equal(await BookingRequest.countDocuments({ status: 'Approved' }), 1);
    assert.equal(await Appointment.countDocuments(), 1);
    assert.equal((await call('/booking-requests', { ...booking, id: 'REQ-NEW' }, null)).status, 409);
});
test('customer account booking generates a safe reference and uses authenticated email', async () => {
    const response = await call('/customer/bookings', { customer: 'Customer', device: 'Laptop', email: 'forged@example.com' }, customer);
    assert.equal(response.status, 201); const result = await response.json(); assert.match(result.id, /^REQ/); assert.equal(result.email, 'customer@example.com');
    assert.equal((await (await call('/booking-requests')).json()).data.length, 1);
});
test('staff APIs reject customer credentials and unauthenticated settings access', async () => {
    assert.equal((await call('/orders', null, customer)).status, 403);
    assert.equal((await call('/settings', null, null)).status, 403);
    assert.equal((await call('/appointments', { date: booking.appointmentDate, timeSlot: '10:00 AM', serviceType: 'BLOCKED' }, customer)).status, 403);
});
test('checked fetch rejects server errors instead of treating them as saved records', async () => {
    await assert.rejects(() => checkedFetch(`${base}/booking-requests`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) }), /required/);
});
test('booking normalization rejects invalid dates and preserves the UK calendar day', () => {
    assert.throws(() => prepareBooking({ ...booking, appointmentDate: 'invalid' }), /valid/);
    assert.equal(prepareBooking({ ...booking, appointmentDate: '2026-07-05T23:00:00Z' }).slotKey, '2026-07-06:11:00 AM');
});
test('UK summer midnight booking appears on the correct calendar day', async () => {
    const summer = { ...booking, appointmentDate: '2026-07-05T23:00:00Z' };
    assert.equal((await call('/booking-requests', summer, null)).status, 201);
    const day = await (await call('/appointments?date=2026-07-05T23:00:00Z')).json();
    assert.equal(day.length, 1); assert.equal(day[0].requestId, booking.id);
    const previous = await (await call('/appointments?date=2026-07-05T12:00:00Z')).json();
    assert.equal(previous.length, 0);
});
test('blocked slots reject bookings and pending bookings cannot be blocked', async () => {
    assert.equal((await call('/appointments', { date: booking.appointmentDate, timeSlot: booking.appointmentSlot, serviceType: 'BLOCKED' })).status, 201);
    assert.equal((await call('/booking-requests', booking, null)).status, 409);
    await Appointment.deleteMany({}); await call('/booking-requests', booking, null);
    assert.equal((await call('/appointments', { date: booking.appointmentDate, timeSlot: booking.appointmentSlot, serviceType: 'BLOCKED' })).status, 409);
});
test('manual job retries create only one repair', async () => {
    const job = { id: 'RT-manual', customer: 'Walk-in', device: 'Laptop' };
    assert.equal((await call('/orders', job)).status, 201);
    assert.equal((await call('/orders', job)).status, 200);
    assert.equal(await Order.countDocuments(), 1);
});
test('portal messages are appended once and preserve concurrent customer replies', async () => {
    await Order.create({ id: 'RT-msg', customer: 'Customer', device: 'Phone', email: 'customer@example.com', notifications: [{ type: 'CUSTOMER_REPLY', text: 'Original reply', isRead: false }] });
    const payload = { text: 'Your repair is underway.', channel: 'PORTAL', clientId: 'message-id-1' };
    const [sent, reply] = await Promise.all([call('/orders/RT-msg/messages', payload), call('/customer/jobs/RT-msg/reply', { message: 'Thank you' }, customer)]);
    assert.equal(sent.status, 200); assert.equal(reply.status, 200);
    assert.equal((await call('/orders/RT-msg/messages', payload)).status, 200);
    const saved = await Order.findOne({ id: 'RT-msg' });
    assert.equal(saved.notifications.length, 3);
    assert.equal(saved.notifications.filter(n => n.clientId === payload.clientId).length, 1);
});
test('archiving preserves history and customer reply restores the conversation', async () => {
    await Order.create({ id: 'RT-msg', customer: 'Customer', device: 'Phone', email: 'customer@example.com', notifications: [{ type: 'PORTAL', text: 'Previous update' }] });
    const archived = await (await call('/orders/RT-msg', { hideFromChat: true }, staff, 'PATCH')).json();
    assert.equal(archived.notifications.length, 1);
    await call('/customer/jobs/RT-msg/reply', { message: 'One more question' }, customer);
    const saved = await Order.findOne({ id: 'RT-msg' });
    assert.equal(saved.hideFromChat, false); assert.equal(saved.chatStatus, 'Open'); assert.equal(saved.notifications.length, 2);
});
test('staff notes and parts cost are excluded from customer APIs', async () => {
    await Order.create({ id: 'RT-MSG', customer: 'Customer', device: 'Phone', email: 'customer@example.com', cost: 50, internalNotes: [{ text: 'Private staff handover' }] });
    const jobs = await (await call('/customer/jobs', null, customer)).json();
    const reply = await (await call('/customer/jobs/RT-MSG/reply', { message: 'Hello' }, customer)).json();
    const tracked = await (await call('/orders/track/RT-MSG', null, null)).json();
    for (const item of [jobs[0], reply, tracked]) { assert.equal(item.internalNotes, undefined); assert.equal(item.cost, undefined); }
});
test('missing SMS configuration returns an error without claiming or recording a send', async () => {
    await Order.create({ id: 'RT-msg', customer: 'Customer', device: 'Phone', phone: '07700900000' });
    const result = await call('/orders/RT-msg/messages', { text: 'Hello', channel: 'SMS', clientId: 'message-id-2' });
    assert.equal(result.status, 400); assert.equal(await MessageDispatch.countDocuments(), 0);
    assert.equal((await Order.findOne({ id: 'RT-msg' })).notifications.length, 0);
});
test('external sends are deduplicated and ambiguous failures are not retried automatically', async () => {
    await Order.create({ id: 'RT-msg', customer: 'Customer', device: 'Phone', phone: '07700900000' });
    let sends = 0;
    const providers = { whatsAppConfigured: true, sendWhatsApp: async () => { sends++; }, sendSMS: async () => {} };
    const body = { text: 'Your repair is ready', channel: 'WHATSAPP', clientId: 'message-id-3' };
    await sendOrderMessage('RT-msg', body, providers); await sendOrderMessage('RT-msg', body, providers); assert.equal(sends, 1);
    const failed = { ...body, clientId: 'message-id-4' };
    const timeout = { ...providers, sendWhatsApp: async () => { sends++; throw new Error('Simulated network timeout'); } };
    await assert.rejects(sendOrderMessage('RT-msg', failed, timeout), /could not be confirmed/);
    await assert.rejects(sendOrderMessage('RT-msg', failed, timeout), /still processing/);
    assert.equal(sends, 2); assert.equal((await Order.findOne({ id: 'RT-msg' })).notifications.length, 1);
});
test('collecting a repair records a stable collection date for revenue reports', async () => {
    await Order.create({ id: 'RT-finance', customer: 'Customer', device: 'Phone' });
    const collected = await (await call('/orders/RT-finance', { status: 'Collected' }, staff, 'PATCH')).json();
    assert.ok(collected.collectedAt);
    const edited = await (await call('/orders/RT-finance', { status: 'Collected', issue: 'Updated handover' }, staff, 'PATCH')).json();
    assert.equal(edited.collectedAt, collected.collectedAt);
});
test('approved bookings get short RT references and concurrent approval retries reuse one job', async () => {
    await BookingRequest.create({ id: 'REQeaa1a64f-cd04-4c97-a979-9f15712f80b1', customer: 'Test', device: 'Phone' });
    const results = await Promise.all(Array.from({ length: 5 }, () => call('/booking-requests/REQeaa1a64f-cd04-4c97-a979-9f15712f80b1/approve', {})));
    const bodies = await Promise.all(results.map(r => { assert.equal(r.status, 200); return r.json(); }));
    assert.match(bodies[0].id, /^RT[A-Z0-9]{8}$/);
    assert.ok(bodies.every(body => body.id === bodies[0].id));
    assert.equal(await Order.countDocuments(), 1);
});
test('existing UUID references are shortened once without breaking old links, edits, replies or creation retries', async () => {
    const longId = 'RT-REQeaa1a64f-cd04-4c97-a979-9f15712f80b1';
    const manualId = 'RTeb32aa20-087b-439f-b985-4a6d269a6efa';
    const original = await Order.create({ id: longId, requestId: longId.slice(3), customer: 'Test', email: 'customer@example.com', device: 'Phone', price: 99, notifications: [{ type: 'SMS', text: 'Original message' }] });
    await Order.create({ id: manualId, customer: 'Walk in', device: 'Laptop' });
    await Order.create({ id: 'RTDHUHEMN9', customer: 'Previous customer', device: 'Tablet' });
    assert.equal((await call('/admin/shorten-order-references', {}, customer)).status, 403);
    const result = await (await call('/admin/shorten-order-references', {})).json();
    assert.equal(result.updated, 2);
    const saved = await Order.findById(original._id);
    assert.match(saved.id, /^RT[A-Z0-9]{8}$/); assert.equal(saved.price, 99); assert.equal(saved.notifications.length, 1);
    assert.equal(saved.updatedAt.toISOString(), original.updatedAt.toISOString());
    assert.deepEqual(saved.legacyIds, [longId]);
    assert.ok(await Order.findOne({ id: 'RTDHUHEMN9' }));
    assert.equal((await (await call('/admin/shorten-order-references', {})).json()).updated, 0);
    for (const reference of [saved.id, longId, longId.toUpperCase(), original.requestId]) {
        const tracked = await (await call(`/orders/track/${reference}`, null, null)).json();
        assert.equal(tracked.id, saved.id);
    }
    const edited = await (await call(`/orders/${longId}`, { status: 'In Progress' }, staff, 'PATCH')).json();
    assert.equal(edited.id, saved.id);
    assert.equal((await call(`/customer/jobs/${longId}/reply`, { message: 'Can I collect?' }, customer)).status, 200);
    const retry = await (await call('/orders', { id: longId, customer: 'Test', device: 'Phone' })).json();
    assert.equal(retry.id, saved.id); assert.equal(await Order.countDocuments(), 3);
});

test('public clients cannot approve themselves and declining preserves a suggestion while freeing the slot', async () => {
    const received = await (await call('/booking-requests', { ...booking, status: 'Approved', decision: 'Approved', alternative: 'Forged' }, null)).json();
    assert.equal(received.status, 'Pending'); assert.equal(received.decision, undefined);
    assert.equal((await call(`/booking-requests/${booking.id}/decline`, { alternative: 'Tuesday at 2 PM' }, customer)).status, 403);
    assert.equal((await call(`/booking-requests/${booking.id}/decline`, {})).status, 400);
    const declined = await (await call(`/booking-requests/${booking.id}/decline`, { alternative: 'Tuesday 3 November at 2 PM' })).json();
    assert.equal(declined.status, 'Declined'); assert.equal(declined.bookingNotification.state, 'failed');
    assert.equal((await (await call('/booking-requests')).json()).data[0].bookingNotification.state, 'failed');
    assert.equal((await (await call('/appointments')).json()).length, 0);
    const requests = await (await call('/customer/requests', null, customer)).json();
    assert.equal(requests[0].alternative, 'Tuesday 3 November at 2 PM');
    assert.equal((await call(`/booking-requests/${booking.id}/approve`, {})).status, 409);
    assert.equal((await call('/booking-requests', { ...booking, id: 'REQ-REPLACEMENT' }, null)).status, 201);
});

function configureWasender(t) {
    const previousKey = process.env.WASENDER_API_KEY;
    const previousUrl = process.env.WASENDER_API_URL;
    process.env.WASENDER_API_KEY = 'test-wasender-key';
    process.env.WASENDER_API_URL = 'https://wasender.test/api/send-message';
    t.after(() => {
        if (previousKey === undefined) delete process.env.WASENDER_API_KEY;
        else process.env.WASENDER_API_KEY = previousKey;
        if (previousUrl === undefined) delete process.env.WASENDER_API_URL;
        else process.env.WASENDER_API_URL = previousUrl;
    });
}

test('booking receipts and approval use configured Wasender WhatsApp once, with pending and confirmed wording', async t => {
    configureWasender(t);
    const originalFetch = globalThis.fetch;
    const texts = [];
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        if (String(url) === 'https://wasender.test/api/send-message') {
            assert.equal(JSON.parse(options.body).to, '+447700900000');
            assert.equal(options.headers.Authorization, 'Bearer test-wasender-key');
            assert.equal(options.headers['Content-Type'], 'application/json');
            texts.push(JSON.parse(options.body).text);
            return new Response('{}', { status: 201 });
        }
        return originalFetch(url, options);
    });
    const payload = { ...booking, phone: '07700 900000' };
    await call('/booking-requests', payload, null);
    await call('/booking-requests', payload, null);
    assert.equal(texts.length, 1); assert.match(texts[0], /pending validation/); assert.doesNotMatch(texts[0], /reply back CONFIRM/);
    const approval = await (await call(`/booking-requests/${booking.id}/approve`, {})).json();
    assert.equal(approval.bookingNotification.state, 'sent');
    await call(`/booking-requests/${booking.id}/approve`, {});
    assert.equal(texts.length, 2); assert.match(texts[1], /booking is confirmed/);
    assert.equal(await MessageDispatch.countDocuments({ channel: 'WHATSAPP' }), 2);
    assert.equal((await call(`/booking-requests/${booking.id}/decline`, { alternative: 'Tuesday at 2 PM' })).status, 409);
});

test('decline text includes the suggestion and uncertain delivery cannot send twice', async t => {
    configureWasender(t);
    await BookingRequest.create({ ...booking, phone: '07700900000' });
    const originalFetch = globalThis.fetch;
    let sends = 0;
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        if (String(url) === 'https://wasender.test/api/send-message') {
            sends++;
            assert.match(JSON.parse(options.body).text, /Friday at 3 PM/);
            throw new Error('Provider timeout');
        }
        return originalFetch(url, options);
    });
    const path = `/booking-requests/${booking.id}/decline`;
    const result = await (await call(path, { alternative: 'Friday at 3 PM' })).json();
    assert.equal(result.status, 'Declined'); assert.equal(result.bookingNotification.state, 'unconfirmed');
    await call(path, { alternative: 'Friday at 3 PM' });
    assert.equal(sends, 1);
});

test('customer account receipt and declined WhatsApp retry use the same Wasender configuration', async t => {
    configureWasender(t);
    const originalFetch = globalThis.fetch;
    const messages = [];
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        if (String(url) === 'https://wasender.test/api/send-message') {
            messages.push(JSON.parse(options.body).text);
            return new Response(messages.length === 2 ? JSON.stringify({ message: 'Too many messages', retry_after: 60 }) : '{}', { status: messages.length === 2 ? 429 : 201 });
        }
        return originalFetch(url, options);
    });
    await call('/customer/bookings', { ...booking, phone: '07700900000' }, customer);
    assert.match(messages[0], /pending validation/);
    const path = `/booking-requests/${booking.id}/decline`;
    const failed = await (await call(path, { alternative: 'Friday at 3 PM' })).json();
    assert.equal(failed.bookingNotification.state, 'failed');
    assert.match(failed.bookingNotification.message, /HTTP 429/);
    assert.match(failed.bookingNotification.message, /Too many messages/);
    assert.match(failed.bookingNotification.message, /Retry after 60 seconds/);
    const storedFailure = await BookingRequest.findOne({ id: booking.id });
    assert.equal(storedFailure.bookingNotification.message, failed.bookingNotification.message);
    const retry = await (await call(path, { alternative: 'Friday at 3 PM' })).json();
    assert.equal(retry.bookingNotification.state, 'sent');
    assert.equal(messages.length, 3); assert.equal(messages[1], messages[2]);
    assert.equal((await (await call('/booking-requests')).json()).data.length, 0);
});


test('Wasender diagnostics identify failures and redact credentials', () => {
    assert.match(wasenderFailure(401, '{"message":"Unauthenticated"}', 'secret'), /HTTP 401.*Unauthenticated.*API key/);
    assert.match(wasenderFailure(422, JSON.stringify({ errors: { to: ['Recipient is not on WhatsApp'] } }), 'secret'), /number is not registered on WhatsApp/);
    const safe = wasenderFailure(403, JSON.stringify({ message: 'Invalid key secret, Bearer abc123' }), 'secret');
    assert.doesNotMatch(safe, /secret|abc123/);
    assert.match(wasenderFailure(403, '<html>private proxy content</html>', 'secret'), /HTTP 403/);
    assert.doesNotMatch(wasenderFailure(403, '<html>private proxy content</html>', 'secret'), /private proxy/);
});

test('staff can clear an approved booking after contact elsewhere without sending or losing history', async t => {
    await call('/booking-requests', booking, null);
    const path = `/booking-requests/${booking.id}/contacted-elsewhere`;
    assert.equal((await call(path, {}, customer)).status, 403);
    assert.equal((await call(path, {})).status, 409);
    await call(`/booking-requests/${booking.id}/approve`, {});
    const originalFetch = globalThis.fetch;
    t.mock.method(globalThis, 'fetch', (url, options) => {
        assert.ok(String(url).startsWith(base), 'No external message should be sent');
        return originalFetch(url, options);
    });
    const result = await (await call(path, {})).json();
    assert.equal(result.status, 'Approved');
    assert.equal(result.contactedElsewhere.by, 'tester');
    assert.ok(result.contactedElsewhere.at);
    assert.equal(result.bookingNotification.state, 'failed');
    const retry = await (await call(path, {})).json();
    assert.equal(retry.contactedElsewhere.at, result.contactedElsewhere.at);
    assert.equal((await (await call('/booking-requests')).json()).data.length, 0);
    assert.equal(await Order.countDocuments(), 1);
    assert.equal(await Appointment.countDocuments(), 1);
    const approvalRetry = await (await call(`/booking-requests/${booking.id}/approve`, {})).json();
    assert.equal(approvalRetry.bookingNotification.state, 'contacted_elsewhere');
});

test('WhatsApp missing-number errors explain the contact action plainly', () => {
    const message = wasenderFailure(422, JSON.stringify({ message: 'The provided JID does not exist on WhatsApp.' }), 'secret');
    assert.match(message, /number is not registered on WhatsApp/);
    assert.match(message, /contacted elsewhere/);
    assert.doesNotMatch(message, /JID|HTTP/);
    assert.match(wasenderFailure(422, JSON.stringify({ message: 'Text is required' }), 'secret'), /Text is required/);
});

test('a booking and a simultaneous staff block can only reserve a slot once', async () => {
    const block = { date: booking.appointmentDate, timeSlot: booking.appointmentSlot, serviceType: 'BLOCKED' };
    const results = await Promise.all([call('/booking-requests', booking, null), call('/appointments', block)]);
    assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
    assert.equal(await BookingRequest.countDocuments() + await Appointment.countDocuments(), 1);
    assert.equal((await (await call('/appointments')).json()).length, 1);
});

test('a retry with changed booking details conflicts and preserves the original request', async () => {
    assert.equal((await call('/booking-requests', booking, null)).status, 201);
    for (const change of [{ appointmentSlot: '10:00 AM' }, { appointmentDate: '2026-10-13' }, { issue: 'Battery' }]) {
        const response = await call('/booking-requests', { ...booking, ...change }, null);
        assert.equal(response.status, 409);
        assert.match((await response.json()).message, /saved booking with different details/);
    }
    const saved = await BookingRequest.findOne({ id: booking.id });
    assert.equal(saved.appointmentSlot, booking.appointmentSlot);
    assert.equal(saved.issue, booking.issue);
});

test('retrying a notification after cancellation leaves the slot available for its new booking', async () => {
    await call('/booking-requests', booking, null);
    await call('/booking-requests/' + booking.id + '/approve', {});
    const appointment = await Appointment.findOne({ requestId: booking.id });
    await call('/appointments/' + appointment._id, null, staff, 'DELETE');
    assert.equal((await call('/booking-requests', { ...booking, id: 'REQ-REPLACEMENT' }, null)).status, 201);
    assert.equal((await call('/booking-requests/' + booking.id + '/approve', {})).status, 200);
    const calendar = await (await call('/appointments')).json();
    assert.deepEqual(calendar.map(row => row.requestId), ['REQ-REPLACEMENT']);
});

test('unmatched WhatsApp replies are retained once for staff and exact UK numbers route to the order', async () => {
    const payload = { event: 'messages.received', data: { messages: { key: { id: 'reply-unique', cleanedSenderPn: '447700900012' }, messageBody: 'Can I bring the charger?' } } };
    await Order.create({ id: 'RT-other', customer: 'Other', device: 'Phone', phone: '900012' });
    for (let i = 0; i < 2; i++) assert.equal((await call('/webhooks/wasender', payload, null)).status, 200);
    assert.equal((await call('/admin/unmatched-replies', null, customer)).status, 403);
    const rows = await (await call('/admin/unmatched-replies')).json();
    assert.equal(rows.length, 1);
    assert.equal(rows[0].text, payload.data.messages.messageBody);
    assert.equal((await Order.findOne({ id: 'RT-other' })).notifications.length, 0);
    await Order.create({ id: 'RT-match', customer: 'Matched', device: 'Laptop', phone: '07700 900012' });
    payload.data.messages.key.id = 'second-reply';
    for (let i = 0; i < 2; i++) assert.equal((await call('/webhooks/wasender', payload, null)).status, 200);
    assert.equal((await Order.findOne({ id: 'RT-match' })).notifications.length, 1);
});

test('a saved booking records its receipt result before responding and staff can retry safely', async t => {
    configureWasender(t);
    const originalFetch = globalThis.fetch;
    let sends = 0;
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        if (String(url) !== process.env.WASENDER_API_URL) return originalFetch(url, options);
        sends++;
        return new Response('{}', { status: sends === 1 ? 429 : 201 });
    });
    const response = await call('/booking-requests', { ...booking, phone: '07700900000' }, null);
    assert.equal(response.status, 201);
    assert.equal(sends, 1);
    assert.equal((await BookingRequest.findOne({ id: booking.id })).receiptIssue.state, 'failed');
    const path = '/booking-requests/' + booking.id + '/receipt';
    assert.equal((await call(path, {}, customer)).status, 403);
    for (let i = 0; i < 2; i++) assert.equal((await (await call(path, {})).json()).state, 'sent');
    assert.equal(sends, 2);
    assert.equal((await BookingRequest.findOne({ id: booking.id })).receiptIssue, undefined);
    await call('/booking-requests/' + booking.id + '/approve', {});
    assert.equal((await call(path, {})).status, 409);
});

test('approval recovers a transient pool checkout timeout and preserves the job on notification failure', async t => {
    configureWasender(t);
    await BookingRequest.create({ ...booking, phone: '07700900000' });
    const timeout = Object.assign(new Error('Timed out while checking out a connection from connection pool'), { name: 'MongoWaitQueueTimeoutError' });
    t.mock.method(BookingRequest, 'findOneAndUpdate', () => { throw timeout; }, { times: 1 });
    t.mock.method(Settings, 'findOne', () => { throw timeout; });
    const response = await call('/booking-requests/' + booking.id + '/approve', {});
    assert.equal(response.status, 200);
    assert.equal((await response.json()).bookingNotification.state, 'unconfirmed');
    assert.equal((await BookingRequest.findOne({ id: booking.id })).status, 'Approved');
    assert.equal(await Order.countDocuments(), 1);
    assert.equal(await Appointment.countDocuments(), 1);
});

test('public booking recovers a checkout error after a committed write using one reference and receipt', async t => {
    configureWasender(t);
    const transaction = mongoose.connection.transaction.bind(mongoose.connection);
    const timeout = Object.assign(new Error('Timed out while checking out a connection from connection pool'), { name: 'MongoWaitQueueTimeoutError' });
    t.mock.method(mongoose.connection, 'transaction', async (...args) => {
        await transaction(...args);
        throw timeout;
    }, { times: 1 });
    const originalFetch = globalThis.fetch;
    let sends = 0;
    t.mock.method(globalThis, 'fetch', (url, options) => {
        if (String(url) !== process.env.WASENDER_API_URL) return originalFetch(url, options);
        sends++;
        return new Response('{}', { status: 201 });
    });
    const result = await call('/booking-requests', { ...booking, id: undefined, phone: '07700900000' }, null);
    assert.equal(result.status, 201);
    assert.equal(await BookingRequest.countDocuments(), 1);
    assert.equal(sends, 1);
});

test('public and account booking forms get a retryable response when the pool stays busy', async t => {
    const lookup = t.mock.method(BookingRequest, 'findOne', () => { throw new Error('Timed out while checking out a connection from connection pool'); });
    for (const [path, token] of [['/booking-requests', null], ['/customer/bookings', customer]]) {
        const response = await call(path, { ...booking, appointmentDate: undefined, appointmentSlot: undefined }, token);
        assert.equal(response.status, 503);
        assert.match((await response.json()).message, /retry from this form/i);
    }
    assert.equal(lookup.mock.callCount(), 4);
    assert.equal(await BookingRequest.countDocuments(), 0);
});
