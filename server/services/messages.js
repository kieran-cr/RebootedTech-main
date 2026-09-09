import Order from '../models/Order.js';
import Settings from '../models/Settings.js';
import MessageDispatch from '../models/MessageDispatch.js';
const error = (message, status = 400) => Object.assign(new Error(message), { status });

export async function sendOrderMessage(orderId, body, { sendWhatsApp, sendSMS, whatsAppConfigured }) {
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    const { channel, clientId } = body;
    if (!text || text.length > 4000) throw error('Enter a message between 1 and 4,000 characters.');
    if (!['PORTAL', 'SMS', 'WHATSAPP'].includes(channel)) throw error('Choose a valid message channel.');
    if (typeof clientId !== 'string' || clientId.length < 8 || clientId.length > 100) throw error('A valid message reference is required.');
    const order = await Order.findOne({ id: orderId });
    if (!order) throw error('Repair job not found.', 404);
    const existing = order.notifications.find(n => n.clientId === clientId);
    if (existing) return order;
    if (channel !== 'PORTAL' && !order.phone) throw error('Add a customer phone number before sending by SMS or WhatsApp.');
    if (channel === 'PORTAL' && !order.email) throw error('Add the customer’s portal email address before sending a portal message.');
    const settings = channel === 'SMS' ? await Settings.findOne() : null;
    if (channel === 'SMS' && !(settings?.twilioSid && settings?.twilioAuthToken && settings?.twilioNumber)) throw error('SMS is not configured. Update messaging settings or choose another channel.');
    if (channel === 'WHATSAPP' && !whatsAppConfigured) throw error('WhatsApp is not configured. Choose another channel or update settings.');
    const append = async () => {
        const updated = await Order.findOneAndUpdate({ id: orderId, 'notifications.clientId': { $ne: clientId } }, {
            $push: { notifications: { clientId, type: channel, text, timestamp: new Date().toISOString(), isRead: true } },
            $set: { hideFromChat: false, chatStatus: 'Waiting Customer' }
        }, { new: true });
        return updated || Order.findOne({ id: orderId });
    };
    // Portal delivery is a single atomic database operation and can safely retry
    // after a connection failure without claiming an external-provider send.
    if (channel === 'PORTAL') return append();
    await MessageDispatch.init();
    try { await MessageDispatch.create({ id: clientId, orderId, text, channel }); }
    catch (err) {
        if (err.code !== 11000) throw err;
        const latest = await Order.findOne({ id: orderId });
        if (latest.notifications.some(n => n.clientId === clientId)) return latest;
        throw error('This message is still processing or delivery is unconfirmed. Refresh the conversation before trying another message.', 409);
    }
    try {
        if (channel === 'WHATSAPP') await sendWhatsApp(order.phone, text);
        if (channel === 'SMS') await sendSMS(order.phone, text, settings);
    } catch (err) {
        // Only an explicit provider rejection is safe to retry. A network timeout
        // may happen after the provider accepted the message.
        if (err.definitive) await MessageDispatch.deleteOne({ id: clientId });
        else await MessageDispatch.updateOne({ id: clientId }, { state: 'unconfirmed' });
        throw error(err.definitive ? 'The provider rejected this message. Check the recipient and settings, then retry.' : 'Delivery could not be confirmed. Check the provider or refresh before sending again to avoid a duplicate.', 502);
    }
    const updated = await append();
    await MessageDispatch.updateOne({ id: clientId }, { state: 'sent' });
    return updated;
}
