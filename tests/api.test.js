import { before, after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import express from 'express';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import router from '../server/routes/api.js';
import BookingRequest from '../server/models/BookingRequest.js';
import Appointment from '../server/models/Appointment.js';
import Order from '../server/models/Order.js';
import { prepareBooking } from '../server/services/bookings.js';
import { checkedFetch } from '../src/lib/api.js';
let mongo, server, base;
const staff = jwt.sign({ username: 'tester', role: 'admin' }, 'dev_secret_key_change_in_prod');
const customer = jwt.sign({ email: 'customer@example.com', role: 'customer' }, 'dev_secret_key_change_in_prod');
const booking = { id: 'REQ-TEST', customer: 'Test Customer', email: 'customer@example.com', device: 'iPhone 15', issue: 'Broken screen', appointmentDate: '2026-10-12T10:00:00.000Z', appointmentSlot: '11:00 AM' };
const call = (path, body, token = staff, method = body ? 'POST' : 'GET') => fetch(`${base}${path}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
before(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    await Promise.all([BookingRequest.init(), Appointment.init(), Order.init()]);
    const app = express(); app.use(express.json()); app.use('/api', router);
    server = app.listen(0); base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => { await new Promise(resolve => server?.close(resolve)); await mongoose.disconnect(); await mongo?.stop(); });
beforeEach(async () => { await Promise.all([BookingRequest.deleteMany({}), Appointment.deleteMany({}), Order.deleteMany({})]); });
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
    assert.equal(await Order.countDocuments(), 1); assert.equal(await BookingRequest.countDocuments(), 0);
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
