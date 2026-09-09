import mongoose from 'mongoose';
// A durable claim prevents double-clicks/retries from sending the same message twice.
const schema = new mongoose.Schema({
    id: { type: String, required: true, unique: true },
    orderId: { type: String, required: true },
    text: { type: String, required: true },
    channel: { type: String, required: true },
    state: { type: String, default: 'sending' }
}, { timestamps: true });
export default mongoose.model('MessageDispatch', schema);
