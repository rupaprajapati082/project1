const mongoose = require('mongoose');

const TradeSchema = new mongoose.Schema({
    symbol: { type: String, required: true },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true },
    buyerId: { type: mongoose.Schema.Types.Mixed }, // Can be ObjectId (User) or String (Bot)
    sellerId: { type: mongoose.Schema.Types.Mixed },
    buyerOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
    sellerOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
    timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Trade', TradeSchema);
