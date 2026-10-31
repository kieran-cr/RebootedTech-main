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
        throw Object.assign(new Error(`WasenderApi error: ${response.status} ${result}`), { definitive: response.status >= 400 && response.status < 500 && response.status !== 408 });
    }

    try {
        return JSON.parse(result);
    } catch {
        return { raw: result };
    }
}

