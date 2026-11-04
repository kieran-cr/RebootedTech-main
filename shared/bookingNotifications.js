// Also translate saved provider errors from before this wording was introduced.
export function bookingNotificationMessage(message = '') {
    if (/JID does not exist on WhatsApp|(?:number|recipient) (?:is )?not (?:registered )?on WhatsApp/i.test(message)) {
        return 'WhatsApp message not sent: this customer’s number is not registered on WhatsApp. Contact the customer by phone, email or another method, then mark them as contacted elsewhere.';
    }
    return message;
}
