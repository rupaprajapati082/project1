const mongoose = require('mongoose');

const AiSignalSchema = new mongoose.Schema({
    symbol: { type: String, required: true, index: true },
    signal: { type: String, enum: ['BUY','SELL','HOLD'], default: 'HOLD' },
    confidence: { type: Number, default: 0 },
    timeframe: { type: String, default: '1h' },
    entry_price: { type: Number, default: 0 },
    take_profit: { type: Number, default: 0 },
    stop_loss: { type: Number, default: 0 },
    reasoning: { type: String, default: '' },
    status: { type: String, default: 'Active' },
    raw: { type: Object },
    generatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('AiSignal', AiSignalSchema);
