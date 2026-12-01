import mongoose from 'mongoose';

const appointmentSchema = new mongoose.Schema({
    id: { type: String, default: () => `AP${Math.floor(Math.random() * 900) + 100}` },
    requestId: { type: String, index: true, sparse: true },
    customerName: { type: String, required: true },
    contact: { type: String, required: true },
    date: { type: Date, required: true },
    timeSlot: { type: String, required: true },
    serviceType: { type: String, default: 'Drop-off' }, // Drop-off, Collection, Consultation
    status: { type: String, default: 'Confirmed' }, // Confirmed, Completed, Cancelled
    notes: { type: String },
    createdAt: { type: Date, default: Date.now }
});

appointmentSchema.index({ date: 1, timeSlot: 1 });

const Appointment = mongoose.model('Appointment', appointmentSchema);
export default Appointment;
