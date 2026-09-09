import mongoose from 'mongoose';

const QuoteSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String },
    deviceType: { type: String, required: true },
    message: { type: String, required: true }
}, { timestamps: true });

export default mongoose.model('Quote', QuoteSchema);
