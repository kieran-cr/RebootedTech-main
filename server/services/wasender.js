import { bookingNotificationMessage } from '../../shared/bookingNotifications.js';
// Keep provider diagnostics readable without exposing credentials or HTML responses.
export function wasenderFailure(status, body, apiKey) {
    let data;
    try { data = JSON.parse(body); } catch { data = {}; }
    const details = [data?.message, typeof data?.error === 'string' ? data.error : data?.error?.message];
    if (data?.errors && typeof data.errors === 'object') details.push(...Object.values(data.errors).flat());
    const reason = [...new Set(details.filter(value => typeof value === 'string'))].join(' ')
        .split(apiKey || '\0').join('[redacted]')
        .replace(/Bearer\s+[^\s"']+/gi, 'Bearer [redacted]')
        .replace(/<[^>]*>/g, '').replace(/[\r\n\t]+/g, ' ').slice(0, 500);
    const guidance = {
        401: 'Check the Wasender API key configured on the server.',
        403: 'Check the Wasender account permissions, subscription and session.',
        404: 'Check the configured Wasender API URL and session.',
        422: 'Check the customer number and the message details.',
        429: 'Wasender has limited sending. Wait before retrying.'
    }[status] || 'Check the Wasender session and message logs before retrying.';
    const retryAfter = Number(data?.retry_after);
    const wait = status === 429 && Number.isFinite(retryAfter) && retryAfter > 0 ? ` Retry after ${Math.ceil(retryAfter)} seconds.` : '';
    return bookingNotificationMessage(`Wasender rejected the WhatsApp message (HTTP ${status}).${reason ? ` ${reason}` : ''} ${guidance}${wait}`);
}

export async function sendWasenderMessage(to, text) {
    const WASENDER_API_KEY = process.env.WASENDER_API_KEY;
    const WASENDER_API_URL = process.env.WASENDER_API_URL || 'https://wasenderapi.com/api/send-message';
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
        const publicMessage = wasenderFailure(response.status, result, WASENDER_API_KEY);
        throw Object.assign(new Error(publicMessage), { publicMessage, definitive: response.status >= 400 && response.status < 500 && response.status !== 408 });
    }

    try {
        return JSON.parse(result);
    } catch {
        return { raw: result };
    }
}

