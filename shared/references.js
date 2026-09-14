// Eight random base-32 characters retain the original short reference format.
// Persistence still enforces uniqueness; references are not authentication tokens.
const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export function shortReference(prefix = 'RT') {
    return prefix + Array.from(globalThis.crypto.getRandomValues(new Uint8Array(8)), byte => alphabet[byte % 32]).join('');
}
export const longOrderReferencePattern = /^RT(?:-REQ)?[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export const isLongOrderReference = value => typeof value === 'string' && longOrderReferencePattern.test(value);
export const exactReference = value => new RegExp(`^${String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
