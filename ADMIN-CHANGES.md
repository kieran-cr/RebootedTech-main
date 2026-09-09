# Admin and booking reliability update

## Cause found in code
The public form ignored failed HTTP responses from POST /booking-requests and swallowed network errors. It then independently created an appointment and displayed success. An appointment could therefore exist without a repair request. Customer-account bookings also used a small random reference space and did not show save errors. Admin refreshes ignored endpoint failures and ran only every five minutes.

## Changes
- One booking-request record stores repair details and the appointment. The calendar derives pending drop-offs from it; the public form no longer performs a second appointment write.
- Stable retry references, server-generated fallback IDs, validation, and a unique sparse slotKey index protect new submissions. Legacy scheduled requests are checked as well.
- Approval is handled on the server with a deterministic job ID. The request is removed only after the job and appointment are saved; retries reuse the job.
- Checked HTTP responses prevent failed saves/deletes appearing successful. Failed refreshes retain previous data and display an error. Refresh runs every 30 seconds and on window focus.
- Sidebar navigation, responsive repair rows, incoming-request summary, operational metrics, readable tables, search, clear collection actions, and persistent navigation.
- Fixed warranty reopen crash, missing staff profile update endpoint, missing statuses in filters, and calendar block actions that previously reported success before requests finished.
- Customer tokens cannot access staff APIs. Settings now require staff authentication. Public appointment responses expose availability only; blocking requires staff access.

## Validation
Run `npm test`, `npm run test:ui`, `npm run lint`, and `npm run build`. API tests use a disposable MongoDB database; browser tests use synthetic customers and stubbed API responses. Install the browser once with `npx playwright install chromium`.

## Deployment and historical records
These are local changes; no production deployment or customer messaging was performed. There is no production database configuration in this checkout, so specific missing jobs from this week have not been verified or recovered.

Deploy the frontend and backend together. Ensure MongoDB has built the BookingRequest sparse unique slotKey index (`BookingRequest.init()` is awaited by the booking save path). Existing requests do not have slotKey and are not rewritten automatically. The legacy repair_dropoff appointment endpoint supports saved request references for old cached clients and refuses orphan writes.

For a read-only report of appointments in the last 14 days without a linked request/job, run `node server/scripts/audit-bookings.js` with the intended MONGODB_URI configured. Review the report before recovering anything: a manually entered replacement may already exist, and older orphan appointments may not contain enough device information to reconstruct the repair.

Confirmation messaging retains the existing provider flow with a five-second outbound timeout. Tests do not send real SMS/WhatsApp messages. Existing third-party dependency audit warnings have not been addressed with breaking upgrades.
