require('dotenv').config();
const mongoose = require('mongoose');
const AiSignal = require('../models/AiSignal');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/stock-simulator';

async function run() {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB for inspection');

    try {
        const symbols = await AiSignal.distinct('symbol');
        if (!symbols || symbols.length === 0) {
            console.log('No AI signals found.');
        } else {
            const results = [];
            for (const s of symbols) {
                const doc = await AiSignal.findOne({ symbol: s }).sort({ generatedAt: -1 }).lean();
                if (doc) results.push(doc);
            }
            console.log(JSON.stringify(results, null, 2));
        }
    } catch (e) {
        console.error('Error querying AiSignal:', e.message);
    } finally {
        await mongoose.disconnect();
    }
}

run();
