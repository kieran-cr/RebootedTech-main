import mongoose from 'mongoose';

const BookingRequestSchema = new mongoose.Schema({
    slotKey: { type: String, unique: true, sparse: true },
    id: { type: String, required: true, unique: true },
    customer: { type: String, required: true },
    email: { type: String },
    phone: { type: String },
    device: { type: String, required: true },
    issue: { type: String },
    priority: { type: String, default: 'Normal' },
    photo: { type: String }, // Base64 or URL
    appointmentDate: { type: Date },
    appointmentSlot: { type: String },
    timestamp: { type: String }
}, { timestamps: true });

export default mongoose.model('BookingRequest', BookingRequestSchema);
