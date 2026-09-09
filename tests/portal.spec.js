import { test, expect } from '@playwright/test';
const orders = [{ id: 'RT-1042', customer: 'Alex Morgan', email: 'alex@example.com', phone: '07700900000', device: 'iPhone 15 Pro', category: 'Phone', issue: 'Screen replacement', status: 'In Progress', price: 120, cost: 45, createdAt: '2026-09-08T10:00:00Z', notifications: [], gallery: [] }, { id: 'RT-1043', customer: 'Sam Wilson', device: 'MacBook Air', category: 'Computer', issue: 'Battery replacement', status: 'Fixed', price: 160, cost: 60, createdAt: '2026-09-08T10:00:00Z', notifications: [], gallery: [] }];
const requests = [{ id: 'REQ-2041', customer: 'Jamie Taylor', email: 'jamie@example.com', phone: '07700900001', device: 'Samsung Galaxy S24', issue: 'Charging port intermittent', appointmentDate: '2026-09-10T12:00:00Z', appointmentSlot: '11:00 AM' }];
async function setup(page) {
    await page.addInitScript(() => { localStorage.setItem('rebooted_auth', 'true'); localStorage.setItem('rebooted_token', 'test-only'); localStorage.setItem('rebooted_user', JSON.stringify({ username: 'tester', displayName: 'Kieran', mustChangePassword: false })); localStorage.setItem('rebooted_view', 'admin'); });
    await page.route('**/api/**', async route => {
        const path = new URL(route.request().url()).pathname;
        let body = [];
        if (path === '/api/orders') body = { data: orders };
        if (path === '/api/booking-requests') body = { data: requests };
        if (path === '/api/quotes') body = { data: [] };
        if (path === '/api/inventory') body = { data: [] };
        if (path === '/api/settings') body = { data: { companyName: 'Rebooted Tech', smsPresets: [], whatsAppPresets: [] } };
        await route.fulfill({ json: body });
    });
}
test('admin navigation, incoming visibility, search, filters and responsive layout', async ({ page }) => {
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await setup(page); await page.goto('http://127.0.0.1:5173/admin');
    await expect(page.getByRole('heading', { name: 'Repairs', exact: true })).toBeVisible();
    await expect(page.getByText('1 incoming booking to review')).toBeVisible();
    await page.screenshot({ path: 'tests/artifacts/admin-desktop.png', fullPage: true });
    await page.getByRole('button', { name: 'Ready for collection 1' }).click();
    await expect(page.getByText('Sam Wilson', { exact: true })).toBeVisible();
    await expect(page.getByText('Alex Morgan', { exact: true })).toHaveCount(0);
    await page.getByRole('navigation').getByRole('button', { name: 'Incoming bookings' }).click();
    await expect(page.getByText('Jamie Taylor', { exact: true })).toBeVisible();
    await page.getByRole('textbox', { name: 'Find an incoming booking' }).fill('jamie');
    await expect(page.getByText('Jamie Taylor', { exact: true })).toBeVisible();
    for (const name of ['New repair', 'Schedule', 'Messages', 'WhatsApp', 'Quote enquiries', 'Completed repairs', 'Customers', 'Inventory', 'Reports', 'Settings']) {
        await page.getByRole('navigation').getByRole('button', { name, exact: true }).click();
        await expect(page.locator('.admin-page-heading h1')).toHaveText(name);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('navigation').getByRole('button', { name: 'Repairs', exact: true }).click();
    await page.screenshot({ path: 'tests/artifacts/admin-mobile.png', fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
});
test('failed refresh is visible and does not discard previous jobs', async ({ page }) => {
    await setup(page); await page.goto('http://127.0.0.1:5173/admin');
    await expect(page.getByText('Alex Morgan', { exact: true })).toBeVisible();
    await page.route('**/api/booking-requests', route => route.fulfill({ status: 500, json: { message: 'Test failure' } }));
    await page.getByRole('button', { name: /Refresh$/ }).click();
    await expect(page.getByRole('alert')).toContainText('Some data could not be refreshed');
    await expect(page.getByText('Alex Morgan', { exact: true })).toBeVisible();
});
test('public booking failure keeps details and retry uses the same reference without an appointment POST', async ({ page }) => {
    const attempts = []; const appointmentWrites = [];
    await page.route('**/api/**', async route => {
        const req = route.request(); const path = new URL(req.url()).pathname;
        if (path.endsWith('/booking-requests')) {
            const body = req.postDataJSON(); attempts.push(body);
            return route.fulfill(attempts.length === 1 ? { status: 500, json: { message: 'Booking could not be saved. Please retry.' } } : { status: 201, json: body });
        }
        if (path.endsWith('/appointments') && req.method() === 'POST') appointmentWrites.push(req.postDataJSON());
        await route.fulfill({ json: path.endsWith('/settings/public') ? {} : [] });
    });
    await page.goto('http://127.0.0.1:5173/booking');
    await page.getByRole('button', { name: '09:00 AM', exact: true }).click();
    await page.getByRole('button', { name: /Next Step/ }).click();
    await page.getByPlaceholder('John Doe', { exact: true }).fill('Test Customer');
    await page.getByPlaceholder('john@example.com').fill('test@example.com');
    await page.getByPlaceholder('07123 456789').fill('07700900000');
    await page.getByPlaceholder('e.g. iPhone 15 Pro Max', { exact: true }).fill('iPhone 15 Pro');
    await page.getByPlaceholder('Describe the problem (e.g. Cracked screen, battery drain...)').fill('Cracked screen');
    await page.getByRole('button', { name: 'Confirm Booking', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('could not be saved');
    await expect(page.getByPlaceholder('John Doe', { exact: true })).toHaveValue('Test Customer');
    await page.getByRole('button', { name: 'Confirm Booking', exact: true }).click();
    await expect(page.getByText(attempts[0].id, { exact: true })).toBeVisible();
    expect(attempts).toHaveLength(2); expect(attempts[0].id).toBe(attempts[1].id); expect(appointmentWrites).toEqual([]);
});
test('failed manual repair creation retains the form and shows an error', async ({ page }) => {
    await setup(page); await page.goto('http://127.0.0.1:5173/admin');
    await page.getByRole('navigation').getByRole('button', { name: 'New repair', exact: true }).click();
    await expect(page.locator('.admin-page-heading h1')).toHaveText('New repair');
    await page.screenshot({ path: 'tests/artifacts/admin-new-repair.png', fullPage: true });
    await page.getByPlaceholder('e.g. John Doe').fill('Manual Test');
    await page.locator('select').filter({ has: page.locator('option[value="Apple"]') }).selectOption('Apple');
    await page.locator('select').filter({ has: page.locator('option[value="Other"]') }).last().selectOption('Other');
    await page.getByPlaceholder('Enter custom model name').fill('Test device');
    await page.getByPlaceholder('What needs fixing?').fill('Battery');
    await page.getByPlaceholder('0.00').nth(0).fill('45.50');
    await page.getByPlaceholder('0.00').nth(1).fill('99.99');
    await page.route('**/api/orders', route => route.fulfill({ status: 500, json: { message: 'Unable to save test repair' } }));
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByRole('alert')).toContainText('Unable to save test repair');
    await expect(page.getByPlaceholder('e.g. John Doe')).toHaveValue('Manual Test');

});
