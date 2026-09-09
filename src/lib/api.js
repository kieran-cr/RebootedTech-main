export async function checkedFetch(url, options) {
    const response = await fetch(url, options);
    if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        const error = new Error(body.message || `Request failed (${response.status}). Please try again.`);
        error.status = response.status;
        throw error;
    }
    return response;
}
