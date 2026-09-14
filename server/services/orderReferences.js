import Order from '../models/Order.js';
import { shortReference, longOrderReferencePattern } from '../../shared/references.js';

export async function approveBookingOrder(request) {
    await Order.init();
    // Older approvals have requestId but no approvalKey. Reuse them on retries.
    const previous = await Order.findOne({ requestId: request.id });
    if (previous) return previous;
    const { _id, __v, createdAt, updatedAt, slotKey, id: requestId, ...details } = request.toObject();
    for (let attempt = 0; attempt < 10; attempt++) {
        try {
            return await Order.findOneAndUpdate({ approvalKey: requestId }, {
                $setOnInsert: { ...details, id: shortReference(), requestId, approvalKey: requestId, status: 'In Queue' }
            }, { upsert: true, new: true, runValidators: true });
        } catch (err) {
            if (err.code !== 11000) throw err;
            const existing = await Order.findOne({ approvalKey: requestId });
            if (existing) return existing;
            // The short ID collided with another order. Generate a different one.
        }
    }
    throw new Error('Could not allocate a repair reference. Please retry.');
}

export async function shortenOrderReferences() {
    await Order.init();
    const orders = await Order.find({ id: longOrderReferencePattern }).select('_id id');
    let updated = 0;
    for (const order of orders) {
        let complete = false;
        for (let attempt = 0; attempt < 10; attempt++) {
            try {
                const result = await Order.updateOne({ _id: order._id, id: order.id }, {
                    $set: { id: shortReference() }, $addToSet: { legacyIds: order.id }
                }, { runValidators: true, timestamps: false });
                updated += result.modifiedCount;
                complete = true;
                break;
            } catch (err) { if (err.code !== 11000) throw err; }
        }
        if (!complete) throw new Error('Could not allocate a short repair reference. Please retry.');
    }
    return { updated };
}
