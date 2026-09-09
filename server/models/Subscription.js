
import mongoose from 'mongoose';

const subscriptionSchema = new mongoose.Schema({
    orderId: { type: String, required: true },
    endpoint: { type: String, required: true },
    keys: {
        p256dh: { type: String, required: true },
        auth: { type: String, required: true }
    },
    createdAt: { type: Date, default: Date.now }
});

export default mongoose.model('Subscription', subscriptionSchema);
