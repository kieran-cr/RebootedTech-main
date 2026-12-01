// A checkout timeout means the driver could not acquire a socket. Only retry
// operations that are idempotent across partial progress and provider claims.
export function isCheckoutTimeout(error) {
    return error?.name === 'MongoWaitQueueTimeoutError' || /timed out while checking out a connection/i.test(error?.message || '');
}

export async function retryCheckout(operation) {
    try { return await operation(); }
    catch (error) {
        if (!isCheckoutTimeout(error)) throw error;
        return operation();
    }
}
