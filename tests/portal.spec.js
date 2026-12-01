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
        if (name === 'Messages') await expect(page.getByRole('heading', { name: 'Inbox' })).toBeVisible();
        else await expect(page.locator('.admin-page-heading h1')).toHaveText(name);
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
            return route.fulfill(attempts.length === 1 ? { status: 500, json: { message: 'Booking could not be saved. Please retry.' } } : { status: 201, json: { ...body, appointmentDate: '2026-12-01T12:00:00Z', appointmentSlot: '10:00 AM' } });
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
    await page.getByRole('button', { name: 'Submit booking request', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('could not be saved');
    await expect(page.getByPlaceholder('John Doe', { exact: true })).toHaveValue('Test Customer');
    await page.getByRole('button', { name: 'Submit booking request', exact: true }).click();
    await expect(page.getByText(attempts[0].id, { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Booking request received' })).toBeVisible();
    await expect(page.getByText(/Your booking request is pending validation/)).toBeVisible();
    await expect(page.getByText('Tuesday, 1 December 2026')).toBeVisible();
    await expect(page.getByText('10:00 AM', { exact: true })).toBeVisible();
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
test('total revenue is visible and opens reports', async ({ page }) => {
    await setup(page);
    await page.route('**/api/orders', route => route.fulfill({ json: { data: [...orders, { ...orders[0], id: 'RT-COLLECTED', status: 'Collected', price: 1250.50 }] } }));
    await page.goto('http://127.0.0.1:5173/admin');
    await expect(page.getByRole('button', { name: /Total revenue/ })).toContainText('£1,250.50');
    await page.getByRole('button', { name: /Total revenue/ }).click();
    await expect(page.locator('.admin-page-heading h1')).toHaveText('Reports');
});

test('messaging supports per-customer drafts, safe archive, failed send and a mobile conversation', async ({ page }) => {
    await setup(page);
    const data = [{ ...orders[0], notifications: [
        { _id: 'm1', type: 'CUSTOMER_REPLY', text: 'Hi, is my phone ready to collect?', timestamp: '2026-09-10T10:00:00Z', isRead: false },
        { _id: 'm2', type: 'SMS', text: 'Hi Alex, the new screen is fitted. We’re finishing the final checks now.', timestamp: '2026-09-10T10:03:00Z', isRead: true }
    ] }, { ...orders[1], email: 'sam@example.com', notifications: [{ _id: 'm3', type: 'CUSTOMER_REPLY', text: 'Thanks for the update!', timestamp: '2026-09-10T09:00:00Z', isRead: true }] }];
    let failSend = true, sendCount = 0; const methods = [];
    await page.route('**/api/orders**', async route => {
        const req = route.request(), path = new URL(req.url()).pathname;
        methods.push(req.method());
        if (path === '/api/orders') return route.fulfill({ json: { data } });
        const order = data.find(o => path.includes(o.id));
        if (!order) return route.fulfill({ json: [] });
        if (path.endsWith('/mark-read')) { order.notifications = order.notifications.map(n => ({ ...n, isRead: true })); return route.fulfill({ json: order }); }
        if (path.endsWith('/messages')) {
            sendCount++;
            if (failSend) return route.fulfill({ status: 502, json: { message: 'Test provider unavailable. Your draft is preserved.' } });
            const payload = req.postDataJSON(); order.notifications.push({ ...payload, _id: 'new-message', type: payload.channel, timestamp: new Date().toISOString(), isRead: true });
            return route.fulfill({ json: order });
        }
        if (req.method() === 'PATCH') Object.assign(order, req.postDataJSON());
        return route.fulfill({ json: order });
    });
    await page.goto('http://127.0.0.1:5173/admin');
    await page.getByRole('navigation').getByRole('button', { name: /Messages/ }).click();
    await page.getByRole('button', { name: /AM Alex Morgan/ }).click();
    await expect(page.getByRole('log')).toContainText('is my phone ready');
    await page.getByRole('textbox', { name: 'Message to Alex Morgan' }).fill('Ready for collection tomorrow.');
    await page.getByRole('button', { name: /SW Sam Wilson/ }).click();
    await expect(page.getByRole('textbox', { name: 'Message to Sam Wilson' })).toHaveValue('');
    await page.getByRole('textbox', { name: 'Message to Sam Wilson' }).fill('Hello Sam');
    await page.getByRole('button', { name: /AM Alex Morgan/ }).click();
    await expect(page.getByRole('textbox', { name: 'Message to Alex Morgan' })).toHaveValue('Ready for collection tomorrow.');
    await page.getByRole('button', { name: 'Toggle repair details' }).click();
    await page.screenshot({ path: 'tests/artifacts/messages-desktop.png', fullPage: true });
    await page.getByRole('button', { name: 'Send message', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('draft is preserved');
    await expect(page.getByRole('textbox', { name: 'Message to Alex Morgan' })).toHaveValue('Ready for collection tomorrow.');
    failSend = false;
    await page.getByRole('button', { name: 'Send message', exact: true }).click();
    await expect(page.getByRole('log')).toContainText('Ready for collection tomorrow.');
    await expect(page.getByRole('textbox', { name: 'Message to Alex Morgan' })).toHaveValue('');
    expect(sendCount).toBe(2);
    await page.getByRole('button', { name: 'Archive conversation', exact: true }).click();
    await expect(page.getByText('This conversation is archived.', { exact: false })).toBeVisible();
    await expect(page.getByRole('log')).toContainText('is my phone ready');
    expect(methods).not.toContain('DELETE');
    await page.getByRole('button', { name: 'Restore conversation', exact: true }).click();
    await page.getByRole('button', { name: 'Close repair details' }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: 'tests/artifacts/messages-mobile.png', fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByRole('button', { name: 'Back to inbox', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Search conversations' })).toBeVisible();
});
test('loading admin repairs existing UUID references and displays the short ID', async ({ page }) => {
    await setup(page);
    const longId = 'RT-REQeaa1a64f-cd04-4c97-a979-9f15712f80b1';
    let corrected = false;
    await page.route('**/api/admin/shorten-order-references', route => { corrected = true; return route.fulfill({ json: { updated: 1 } }); });
    await page.route('**/api/orders', route => route.fulfill({ json: { data: [{ ...orders[0], id: corrected ? 'RT7K3M9Q2A' : longId }] } }));
    await page.goto('http://127.0.0.1:5173/admin');
    await expect(page.locator('.admin-repair-table')).toContainText('RT7K3M9Q2A');
    await expect(page.locator('.admin-repair-table')).not.toContainText(longId);
    expect(corrected).toBe(true);
});

test('admin can decline with an alternative time and retry a failed WhatsApp message', async ({ page }) => {
    await setup(page);
    const attempts = [];
    await page.route('**/api/booking-requests/REQ-2041/decline', async route => {
        attempts.push(route.request().postDataJSON());
        await route.fulfill({ json: { ...requests[0], status: 'Declined', bookingNotification: attempts.length === 1 ? { state: 'failed', message: 'Wasender rejected the WhatsApp message. Check settings, then retry.' } : { state: 'sent' } } });
    });
    await page.goto('http://127.0.0.1:5173/admin');
    await page.getByRole('navigation').getByRole('button', { name: 'Incoming bookings' }).click();
    await page.getByRole('button', { name: 'Decline / suggest time' }).click();
    await page.getByLabel('Alternative day and time').fill('Tuesday 3 November at 2 PM');
    await page.getByRole('button', { name: 'Decline and message customer' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Booking declined.' })).toContainText('Wasender rejected');
    await page.getByRole('row').filter({ hasText: 'Jamie Taylor' }).getByRole('button', { name: 'Retry message' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Booking declined.' })).toContainText('Customer WhatsApp message sent');
    expect(attempts).toEqual([{ alternative: 'Tuesday 3 November at 2 PM' }, { alternative: 'Tuesday 3 November at 2 PM' }]);
});

test('approved bookings can be marked contacted elsewhere and stay cleared after refresh', async ({ page }) => {
    await setup(page);
    let cleared = false, fail = true;
    await page.route('**/api/booking-requests', route => route.fulfill({ json: { data: cleared ? [] : [{ ...requests[0], status: 'Approved', bookingNotification: { state: 'failed', message: 'Wasender rejected the WhatsApp message (HTTP 422). The provided JID does not exist on WhatsApp.' } }] } }));
    await page.route('**/api/booking-requests/REQ-2041/contacted-elsewhere', route => {
        if (fail) return route.fulfill({ status: 500, json: { message: 'Unable to save contact confirmation' } });
        cleared = true;
        return route.fulfill({ json: { ...requests[0], status: 'Approved', contactedElsewhere: { at: new Date().toISOString() } } });
    });
    await page.goto('http://127.0.0.1:5173/admin');
    await page.getByRole('navigation').getByRole('button', { name: 'Incoming bookings' }).click();
    await expect(page.getByText(/number is not registered on WhatsApp/)).toBeVisible();
    const button = page.getByRole('button', { name: 'Approved — customer contacted elsewhere' });
    await button.click();
    await expect(page.getByRole('alert')).toContainText('Unable to save contact confirmation');
    await expect(page.getByText('Jamie Taylor', { exact: true })).toBeVisible();
    fail = false;
    await button.click();
    await expect(page.getByText('Jamie Taylor', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('status').filter({ hasText: 'Booking approved.' })).toContainText('Customer contacted elsewhere');
    await page.getByRole('button', { name: /Refresh$/ }).click();
    await expect(page.getByText('No pending booking requests.')).toBeVisible();
});

test('a saved booking appears in an active search even if inventory is offline', async ({ page }) => {
    await setup(page);
    let newRequests = [];
    await page.route('**/api/booking-requests', route => route.fulfill({ json: { data: newRequests } }));
    await page.goto('http://127.0.0.1:5173/admin');
    const search = page.getByPlaceholder(/Search all jobs/);
    await search.fill('Jamie Taylor');
    await expect(page.getByRole('button', { name: /Refresh$/ })).toBeEnabled();
    await page.route('**/api/inventory', route => route.abort('failed'));
    newRequests = requests;
    await page.getByRole('button', { name: /Refresh$/ }).click();
    await expect(page.getByText('Pending Booking Requests (1)', { exact: false })).toBeVisible();
    await page.getByRole('navigation').getByRole('button', { name: 'Incoming bookings' }).click();
    await expect(page.getByText('Jamie Taylor', { exact: true }).last()).toBeVisible();
});

test('schedule waits for the selected date before enabling actions', async ({ page }) => {
    await setup(page);
    let heldRoute;
    await page.route('**/api/appointments?date=*', async route => {
        if (!heldRoute) { heldRoute = route; return; }
        await route.fulfill({ json: [{ _id: 'new', timeSlot: '10:00 AM', customerName: 'Selected day customer', serviceType: 'Repair drop-off' }] });
    });
    await page.goto('http://127.0.0.1:5173/admin');
    await expect(page.getByText('1 incoming booking to review')).toBeVisible();
    await page.getByRole('navigation').getByRole('button', { name: 'Schedule' }).click();
    await expect.poll(() => Boolean(heldRoute)).toBe(true);
    await expect(page.getByRole('button', { name: 'Block Day' })).toBeDisabled();
    await expect(page.getByText('No bookings for this date.')).toHaveCount(0);
    await page.locator('.react-datepicker__day:not(.react-datepicker__day--selected):not(.react-datepicker__day--outside-month)').first().click();
    await expect(page.getByText('Selected day customer')).toBeVisible();
    await heldRoute.fulfill({ json: [] });
    await expect(page.getByText('Selected day customer')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Block Day' })).toBeEnabled();
});

test('staff can read a WhatsApp reply without a matching repair', async ({ page }) => {
    await setup(page);
    await page.route('**/api/admin/unmatched-replies', route => route.fulfill({ json: [
        { _id: 'reply1', phone: '447700900012', text: 'Can I bring the charger?', createdAt: '2026-12-01T10:00:00Z' }
    ] }));
    await page.goto('http://127.0.0.1:5173/admin');
    await page.getByRole('navigation').getByRole('button', { name: 'Messages', exact: true }).click();
    await page.getByText('Unmatched WhatsApp replies', { exact: true }).click();
    await expect(page.getByText('Can I bring the charger?', { exact: true })).toBeVisible();
});

test('staff can check a missed pending WhatsApp receipt from Incoming bookings', async ({ page }) => {
    await setup(page);
    let attempts = 0;
    await page.route('**/api/booking-requests/REQ-2041/receipt', route => {
        attempts++;
        return route.fulfill({ json: { state: 'sent' } });
    });
    await page.goto('http://127.0.0.1:5173/admin');
    await page.getByRole('navigation').getByRole('button', { name: 'Incoming bookings' }).click();
    await page.getByRole('button', { name: 'Check or retry receipt' }).click();
    await expect(page.getByText('WhatsApp receipt accepted by Wasender.')).toBeVisible();
    expect(attempts).toBe(1);
});

test('workspace refreshes at ten minutes and ignores window focus', async ({ page }) => {
    await setup(page);
    let refreshes = 0;
    page.on('request', request => { if (new URL(request.url()).pathname === '/api/orders') refreshes++; });
    await page.clock.install();
    await page.goto('http://127.0.0.1:5173/admin');
    await expect(page.getByText(/Refreshes every 10 minutes/)).toBeVisible();
    const initial = refreshes;
    await page.clock.fastForward('00:30');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.clock.fastForward('09:29');
    expect(refreshes).toBe(initial);
    await page.clock.fastForward(1000);
    await expect.poll(() => refreshes).toBe(initial + 1);
    await page.getByRole('button', { name: 'Refresh', exact: false }).filter({ hasText: /^🔄 Refresh$/ }).click();
    await expect.poll(() => refreshes).toBe(initial + 2);
});
