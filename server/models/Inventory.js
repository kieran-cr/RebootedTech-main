import mongoose from 'mongoose';

const InventorySchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true },
    item: { type: String, required: true },
    stock: { type: Number, default: 0 },
    cost: { type: Number, default: 0 },
    price: { type: Number, default: 0 },
    category: { type: String, required: true }
}, { timestamps: true });

export default mongoose.model('Inventory', InventorySchema);
