const mongoose = require('mongoose');

const LoginLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  email: String,
  success: Boolean,
  ip: String,
  ua: String,
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('LoginLog', LoginLogSchema);
