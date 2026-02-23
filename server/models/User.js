const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  balance: { type: Number, default: 100000 }, // Starting balance $100k
  marginUsed: { type: Number, default: 0 },
  equity: { type: Number, default: 100000 },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('User', UserSchema);
