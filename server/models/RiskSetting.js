const mongoose = require('mongoose');

const RiskSettingSchema = new mongoose.Schema({
  marginCallLevel: { type: Number, default: 0.5 }, // 50%
  stopOutLevel: { type: Number, default: 0.2 },    // 20%
  autoLiquidation: { type: Boolean, default: true },
  updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('RiskSetting', RiskSettingSchema);
