const { Tick, Candle } = require('../models/MarketData');
const MatchingEngine = require('./MatchingEngine');

class MarketSimulator {
    constructor() {
        this.symbols = {
            'AAPL': { price: 150, volatility: 0.001, liquidity: 500, trend: 0 },
            'TSLA': { price: 700, volatility: 0.003, liquidity: 300, trend: 0 },
            'BTC': { price: 45000, volatility: 0.005, liquidity: 100, trend: 0 },
            'GOLD': { price: 1800, volatility: 0.0005, liquidity: 1000, trend: 0 },
            // Indices
            'SPX': { price: 4400, volatility: 0.0008, liquidity: 2000, trend: 0 }, // USA
            'NDX': { price: 15000, volatility: 0.0012, liquidity: 1500, trend: 0 }, // USA Tech
            'FTSE': { price: 7100, volatility: 0.0007, liquidity: 1000, trend: 0 }, // UK
            'DAX': { price: 15500, volatility: 0.0009, liquidity: 1200, trend: 0 }, // Germany
            'N225': { price: 28000, volatility: 0.0011, liquidity: 1000, trend: 0 }, // Japan
            'SENSEX': { price: 65000, volatility: 0.0009, liquidity: 1200, trend: 0 }, // India BSE Sensex
            'NIFTY': { price: 19500, volatility: 0.0009, liquidity: 1200, trend: 0 }, // India NSE Nifty 50
            // Forex
            'EURUSD': { price: 1.18, volatility: 0.0003, liquidity: 5000, trend: 0 }, // Eurozone/USA
            'GBPUSD': { price: 1.38, volatility: 0.0004, liquidity: 4000, trend: 0 }, // UK/USA
            'USDJPY': { price: 110.50, volatility: 0.0003, liquidity: 4500, trend: 0 }, // USA/Japan
            'AUDUSD': { price: 0.73, volatility: 0.0005, liquidity: 3000, trend: 0 }, // Australia/USA
            'USDCAD': { price: 1.25, volatility: 0.0004, liquidity: 3000, trend: 0 }, // USA/Canada
            // Commodities
            'OIL': { price: 70, volatility: 0.002, liquidity: 800, trend: 0 },
            'NGAS': { price: 3.8, volatility: 0.003, liquidity: 600, trend: 0 },
            'SILVER': { price: 25, volatility: 0.0008, liquidity: 900, trend: 0 }
        };
        this.interval = null;
        this.events = null;
        this.history = {}; // Store recent price history for trend followers

        // Bot configs
        this.botTypes = ['noise', 'trend', 'market_maker'];
    }

    start(emitter) {
        this.events = emitter;
        this.interval = setInterval(() => this.tick(), 1000); // 1 second ticks
        this.candleInterval = null; // Deprecated, handled by AnalyticsEngine
        this.newsInterval = setInterval(() => this.generateNews(), 45000); // News every 45s
        this.botInterval = setInterval(() => this.runBots(), 2000); // Bots act every 2s
    }

    generateNews() {
        const headlines = [
            { msg: 'Federal Reserve hints at rate cut!', impact: 0.02, sentiment: 'bullish' },
            { msg: 'Tech giant reports record earnings.', impact: 0.015, sentiment: 'bullish' },
            { msg: 'Global supply chain disruption reported.', impact: -0.012, sentiment: 'bearish' },
            { msg: 'New breakthrough in renewable energy.', impact: 0.008, sentiment: 'bullish' },
            { msg: 'Crypto regulation concerns rise.', impact: -0.025, sentiment: 'bearish' },
            { msg: 'Unemployment hits record low.', impact: 0.01, sentiment: 'bullish' },
            { msg: 'Oil prices spike amid tensions.', impact: -0.015, sentiment: 'bearish' }
        ];
        const news = headlines[Math.floor(Math.random() * headlines.length)];
        const symbol = Object.keys(this.symbols)[Math.floor(Math.random() * Object.keys(this.symbols).length)];

        // Immediate price impact + set trend drift
        this.symbols[symbol].price *= (1 + news.impact);
        this.symbols[symbol].trend = news.impact * 0.1; // News has lasting drift

        if (this.events) {
            this.events.emit('news', { ...news, symbol, timestamp: new Date() });
        }
    }

    tick() {
        for (const symbol in this.symbols) {
            const data = this.symbols[symbol];

            // Drift towards mean or news trend
            const drift = data.trend;
            const shock = (Math.random() - 0.5) * 2 * data.volatility;

            data.price *= (1 + drift + shock);

            // Decaying trend
            data.trend *= 0.95;

            // Update history for trend following bots
            if (!this.history[symbol]) this.history[symbol] = [];
            this.history[symbol].push(data.price);
            if (this.history[symbol].length > 20) this.history[symbol].shift();

            if (this.events) {
                this.events.emit('ticker', { symbol, price: data.price });
            }
        }
    }

    runBots() {
        for (const symbol in this.symbols) {
            // Each symbol gets a few bot actions per cycle
            const actionCount = 1 + Math.floor(Math.random() * 3);
            for (let i = 0; i < actionCount; i++) {
                const type = this.botTypes[Math.floor(Math.random() * this.botTypes.length)];
                this.executeBotAction(type, symbol);
            }
        }
    }

    async executeBotAction(type, symbol) {
        const MatchingEngine = require('./MatchingEngine'); // Lazy require
        const data = this.symbols[symbol];
        const price = data.price;

        if (type === 'noise') {
            const side = Math.random() > 0.5 ? 'buy' : 'sell';
            const qty = Math.floor(Math.random() * 10) + 1;
            await MatchingEngine.addOrder({
                symbol, side, type: 'market', quantity: qty, isBot: true
            });
        }
        else if (type === 'trend') {
            const hist = this.history[symbol];
            if (hist && hist.length >= 2) {
                const prev = hist[hist.length - 2];
                const curr = hist[hist.length - 1];
                const side = curr > prev ? 'buy' : 'sell';
                const qty = Math.floor(Math.random() * 20) + 5;
                if (Math.random() > 0.7) { // Trend followers don't act every time
                    await MatchingEngine.addOrder({
                        symbol, side, type: 'market', quantity: qty, isBot: true
                    });
                }
            }
        }
        else if (type === 'market_maker') {
            // Maintain limit orders around current price
            const spread = price * 0.001; // 0.1% spread
            const qty = Math.floor(Math.random() * 50) + 20;

            // Place bid
            await MatchingEngine.addOrder({
                symbol,
                side: 'buy',
                type: 'limit',
                price: price - spread * (0.5 + Math.random()),
                quantity: qty,
                isBot: true
            });

            // Place ask
            await MatchingEngine.addOrder({
                symbol,
                side: 'sell',
                type: 'limit',
                price: price + spread * (0.5 + Math.random()),
                quantity: qty,
                isBot: true
            });

            // Periodically clean up old bot orders? 
            // In this simple sim, we can just let them stay or have a "cleanup" logic
        }
    }

    async generateCandles() {
        for (const symbol in this.symbols) {
            const hist = this.history[symbol] || [this.symbols[symbol].price];
            const open = hist[0];
            const close = hist[hist.length - 1];
            const high = Math.max(...hist);
            const low = Math.min(...hist);
            const volume = 1000 + Math.random() * 5000;

            const candle = new Candle({
                symbol,
                open,
                high,
                low,
                close,
                volume,
                timestamp: new Date()
            });

            await candle.save();
            if (this.events) {
                this.events.emit('candle', candle);
            }
        }
    }
}

module.exports = new MarketSimulator();
