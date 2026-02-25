const express = require('express');
const router = express.Router();
const AiSignal = require('../models/AiSignal');

// Get latest signals for all symbols (one per symbol)
router.get('/', async (req, res) => {
    try {
        // Aggregate to get latest per symbol
        const latest = await AiSignal.aggregate([
            { $sort: { generatedAt: -1 } },
            { $group: { _id: "$symbol", doc: { $first: "$ROOT" } } },
            { $replaceRoot: { newRoot: "$doc" } }
        ]);
        res.json(latest);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get latest signal for a specific symbol
router.get('/:symbol', async (req, res) => {
    try {
        const symbol = req.params.symbol.toUpperCase();
        const doc = await AiSignal.findOne({ symbol }).sort({ generatedAt: -1 });
        if (!doc) return res.status(404).json({ error: 'Not found' });
        res.json(doc);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
