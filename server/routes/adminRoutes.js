const express = require('express');
const User = require('../models/User');
const ContactMessage = require('../models/ContactMessage');
const MarketSimulator = require('../engine/MarketSimulator');

const router = express.Router();

function requireAdmin(req, res, next) {
  const flag = req.headers['x-admin'];
  if (flag === 'true' || flag === '1') return next();
  return res.status(403).json({ error: 'Admin only' });
}

// Get all users
router.get('/users', requireAdmin, async (req, res) => {
  try {
    const users = await User.find({}).select('-password');
    res.json(users);
  } catch (e) {
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Update user (e.g., balance or role)
router.patch('/users/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { balance, role } = req.body;
    const user = await User.findById(id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (typeof balance === 'number') user.balance = balance;
    if (role) user.role = role;
    await user.save();
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// List contact messages
router.get('/messages', requireAdmin, async (req, res) => {
  try {
    const msgs = await ContactMessage.find({}).sort({ createdAt: -1 });
    res.json(msgs);
  } catch (e) {
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

// Upsert market symbol (price/vol/liquidity)
router.post('/market/upsert', requireAdmin, (req, res) => {
  try {
    const { symbol, price, volatility, liquidity } = req.body || {};
    if (!symbol) return res.status(400).json({ error: 'symbol required' });
    const sym = symbol.toUpperCase();
    const exists = MarketSimulator.symbols[sym];
    MarketSimulator.symbols[sym] = {
      price: typeof price === 'number' ? price : (exists?.price ?? 100),
      volatility: typeof volatility === 'number' ? volatility : (exists?.volatility ?? 0.001),
      liquidity: typeof liquidity === 'number' ? liquidity : (exists?.liquidity ?? 1000),
      trend: exists?.trend ?? 0
    };
    // emit a ticker to update clients
    if (MarketSimulator.events) {
      MarketSimulator.events.emit('ticker', { symbol: sym, price: MarketSimulator.symbols[sym].price });
    }
    res.json({ ok: true, data: MarketSimulator.symbols[sym] });
  } catch (e) {
    res.status(500).json({ error: 'Failed to upsert market symbol' });
  }
});

module.exports = router;
