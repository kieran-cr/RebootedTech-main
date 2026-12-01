import mongoose from 'mongoose';

const OrderSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true },
    requestId: { type: String, index: true, sparse: true },
    approvalKey: { type: String, unique: true, sparse: true },
    legacyIds: [{ type: String }],
    customer: { type: String, required: true },
    email: { type: String },
    phone: { type: String },
    device: { type: String, required: true },
    category: { type: String, default: 'Phone' },
    status: { type: String, default: 'In Queue' },
    lastUpdate: { type: String },
    issue: { type: String },
    priority: { type: String, default: 'Normal' },
    price: { type: Number, default: 0 },
    cost: { type: Number, default: 0 },
    technician: { type: String, default: 'Not Assigned' },
    photo: { type: String }, // Base64 or URL
    gallery: [{ type: String }],
    fixedAt: { type: Date },
    collectedAt: { type: Date },
    hideFromChat: { type: Boolean, default: false },
    isPinned: { type: Boolean, default: false },
    chatStatus: { type: String, default: 'Open' },
    chatColor: { type: String, default: '#ffffff' },
    notifications: [{
        clientId: String,
        type: { type: String }, // SMS, Email, CUSTOMER_REPLY
        text: String,
        timestamp: String,
        isRead: { type: Boolean, default: true }
    }],
    internalNotes: [{
        text: { type: String, required: true },
        author: { type: String, default: 'Staff' },
        timestamp: { type: String }
    }]
}, { timestamps: true });

export default mongoose.model('Order', OrderSchema);
