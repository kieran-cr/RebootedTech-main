import { sendWasenderMessage } from './wasender.js';
import Settings from '../models/Settings.js';
import MessageDispatch from '../models/MessageDispatch.js';

export const customerPortalUrl = 'https://rebooted-tech.co.uk/portal';

export async function sendSMS(phone, text, settings) {
    let to = phone.replace(/[^0-9+]/g, '');
    if (to.startsWith('0')) to = '+44' + to.slice(1);
    else if (to.startsWith('44')) to = '+' + to;
    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${settings.twilioSid}/Messages.json`, {
        method: 'POST', signal: AbortSignal.timeout(10000),
        headers: { Authorization: 'Basic ' + Buffer.from(`${settings.twilioSid}:${settings.twilioAuthToken}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ From: settings.twilioNumber, To: to, Body: text })
    });
    if (!response.ok) throw Object.assign(new Error('SMS provider rejected the message'), { definitive: response.status >= 400 && response.status < 500 && response.status !== 408 });
}

export function bookingMessage(request, event, settings) {
    const date = request.appointmentDate ? new Date(request.appointmentDate).toLocaleDateString('en-GB', { timeZone: 'Europe/London' }) : '';
    const slot = [date, request.appointmentSlot].filter(Boolean).join(' at ');
    const intro = `Hi ${request.customer}, `;
    const detail = event === 'received'
        ? `your booking request has been received and is pending validation.${slot ? ` Requested drop-off: ${slot}.` : ''} Please wait for our confirmation before attending.`
        : event === 'approved'
            ? `your booking is confirmed.${slot ? ` Drop-off: ${slot}.` : ''}${settings.companyAddress ? ` Location: ${settings.companyAddress}.` : ''}`
            : `we cannot accept your requested booking${slot ? ` for ${slot}` : ''}. Suggested alternative: ${request.alternative}. This is a suggestion, not a confirmed appointment. Please contact us or submit a new booking request for a suitable time.`;
    return `${intro}${detail} Ref: ${request.id}. ${settings.companyName || 'Rebooted Tech'}. ${customerPortalUrl}`;
}

// Durable provider claims avoid duplicate texts on retries, including uncertain timeouts.
export async function notifyBooking(request, event, deliver = sendWasenderMessage) {
    if (!request.phone) return { state: 'failed', message: 'Customer has no phone number. Contact them directly.' };
    if (!process.env.WASENDER_API_KEY) return { state: 'failed', message: 'WhatsApp is not configured. Set the existing Wasender API key on the server, then retry the message.' };
    const settings = await Settings.findOne().select('companyAddress companyName').lean() || {};
    const id = `booking:${request.id}:${event}`;
    await MessageDispatch.init();
    try { await MessageDispatch.create({ id, orderId: request.id, channel: 'WHATSAPP', text: bookingMessage(request, event, settings) }); }
    catch (err) {
        if (err.code !== 11000) throw err;
        const previous = await MessageDispatch.findOne({ id });
        return previous?.state === 'sent' ? { state: 'sent' } : { state: 'unconfirmed', message: 'WhatsApp delivery is unconfirmed. Check Wasender before sending another message.' };
    }
    try { await deliver(request.phone, bookingMessage(request, event, settings), settings); }
    catch (err) {
        if (err.definitive) await MessageDispatch.deleteOne({ id });
        else await MessageDispatch.updateOne({ id }, { state: 'unconfirmed' });
        return { state: err.definitive ? 'failed' : 'unconfirmed', message: err.definitive ? (err.publicMessage || 'Wasender rejected the WhatsApp message. Check the number and connection, then retry the message.') : 'WhatsApp delivery is unconfirmed. Check Wasender before sending another message.' };
    }
    await MessageDispatch.updateOne({ id }, { state: 'sent' });
    return { state: 'sent' };
}
