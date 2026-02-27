const express = require('express');
const ContactMessage = require('../models/ContactMessage');

const router = express.Router();

router.post('/contact', async (req, res) => {
  try {
    const { name, email, message } = req.body || {};
    if (!name || !email || !message) return res.status(400).json({ error: 'Missing fields' });
    const doc = await ContactMessage.create({ name, email, message });
    res.json({ ok: true, id: doc._id });
  } catch (e) {
    res.status(500).json({ error: 'Failed to submit message' });
  }
});

module.exports = router;
