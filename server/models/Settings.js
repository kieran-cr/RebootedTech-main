import mongoose from 'mongoose';

const SettingsSchema = new mongoose.Schema({
    smsNumber: { type: String, default: '07700 900555' },
    companyName: { type: String, default: 'Rebooted Tech' },
    companyAddress: { type: String, default: 'Unit 4, Tech Plaza, London, UK' },
    twilioSid: { type: String, default: '' },
    twilioAuthToken: { type: String, default: '' },
    twilioNumber: { type: String, default: '' },
    smsPresets: [{
        id: Number,
        label: String,
        text: String
    }],
    whatsappTemplates: [{
        id: Number,
        label: String,
        text: String
    }],
    businessHours: {
        type: Object,
        default: {
            Monday: { isOpen: true, open: '09:00', close: '17:00' },
            Tuesday: { isOpen: true, open: '09:00', close: '17:00' },
            Wednesday: { isOpen: true, open: '09:00', close: '17:00' },
            Thursday: { isOpen: true, open: '09:00', close: '17:00' },
            Friday: { isOpen: true, open: '09:00', close: '17:00' },
            Saturday: { isOpen: false, open: '10:00', close: '16:00' },
            Sunday: { isOpen: false, open: '10:00', close: '16:00' }
        }
    }
}, { timestamps: true });

export default mongoose.model('Settings', SettingsSchema);
