const mongoose = require('mongoose');

const OrderSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    symbol: { type: String, required: true },
    side: { type: String, enum: ['buy', 'sell'], required: true },
    type: { type: String, enum: ['market', 'limit'], required: true },
    price: { type: Number }, // Required for limit orders
    quantity: { type: Number, required: true },
    filledQuantity: { type: Number, default: 0 },
    status: {
        type: String,
        enum: ['pending', 'partially_filled', 'filled', 'cancelled'],
        default: 'pending'
    },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Order', OrderSchema);
