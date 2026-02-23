const mongoose = require('mongoose');

const TickSchema = new mongoose.Schema({
    symbol: { type: String, required: true },
    price: { type: Number, required: true },
    timestamp: { type: Date, default: Date.now }
});

const CandleSchema = new mongoose.Schema({
    symbol: { type: String, required: true },
    open: { type: Number, required: true },
    high: { type: Number, required: true },
    low: { type: Number, required: true },
    close: { type: Number, required: true },
    volume: { type: Number, default: 0 },
    interval: { type: String, default: '1m' }, // e.g., '1m', '5m', '1h'
    timestamp: { type: Date, required: true }
});

module.exports = {
    Tick: mongoose.model('Tick', TickSchema),
    Candle: mongoose.model('Candle', CandleSchema)
};
