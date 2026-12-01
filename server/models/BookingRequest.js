import mongoose from 'mongoose';

const BookingRequestSchema = new mongoose.Schema({
    status: { type: String, enum: ['Pending', 'Approved', 'Declined'], default: 'Pending' },
    decision: { type: String, enum: ['Approved', 'Declined'] },
    alternative: { type: String },
    contactedElsewhere: { at: Date, by: String },
    receiptIssue: { type: new mongoose.Schema({ state: String, message: String }, { _id: false }) },
    bookingNotification: { state: String, message: String },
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

BookingRequestSchema.index({ appointmentDate: 1, appointmentSlot: 1 });

export default mongoose.model('BookingRequest', BookingRequestSchema);
