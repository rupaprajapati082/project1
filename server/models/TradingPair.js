const mongoose = require('mongoose');

const TradingPairSchema = new mongoose.Schema({
  symbol: { type: String, unique: true, required: true },
  enabled: { type: Boolean, default: true },
  spread: { type: Number, default: 0.001 },
  leverageLimit: { type: Number, default: 10 },
  feedSource: { type: String, enum: ['simulator','real','hybrid'], default: 'hybrid' },
  updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('TradingPair', TradingPairSchema);
