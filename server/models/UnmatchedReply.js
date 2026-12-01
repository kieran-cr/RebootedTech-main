import mongoose from 'mongoose';

const schema = new mongoose.Schema({
    phone: { type: String, required: true },
    text: { type: String, required: true },
    providerKey: { type: String, unique: true, sparse: true }
}, { timestamps: true });

export default mongoose.model('UnmatchedReply', schema);
