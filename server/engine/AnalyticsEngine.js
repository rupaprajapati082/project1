const { Candle } = require('../models/MarketData');
const MatchingEngine = require('./MatchingEngine');

class AnalyticsEngine {
    constructor() {
        this.currentCandles = {}; // { symbol: { open, high, low, close, volume, startTime } }
        this.CANDLE_INTERVAL = 60000; // 1 minute
    }

    start(emitter) {
        this.events = emitter;

        // Listen to ticker updates (from both MarketSimulator and MatchingEngine)
        this.events.on('ticker', (data) => {
            this.processTick(data);
        });

        // Listen to trades for volume (optional, if ticker doesn't include volume)
        this.events.on('trade', (trade) => {
            this.updateVolume(trade);
        });
    }

    processTick({ symbol, price }) {
        const now = Date.now();
        const intervalStart = now - (now % this.CANDLE_INTERVAL);

        if (!this.currentCandles[symbol] || this.currentCandles[symbol].startTime !== intervalStart) {
            // Finalize previous candle if exists
            if (this.currentCandles[symbol]) {
                this.saveCandle(this.currentCandles[symbol]);
            }

            // Start new candle
            this.currentCandles[symbol] = {
                symbol,
                open: price,
                high: price,
                low: price,
                close: price,
                volume: 0,
                startTime: intervalStart
            };
        }

        // Update current candle
        const candle = this.currentCandles[symbol];
        candle.close = price;
        if (price > candle.high) candle.high = price;
        if (price < candle.low) candle.low = price;
        
        // Emit partial candle update for real-time charts (optional)
        // this.events.emit('candle_update', candle);
    }

    updateVolume(trade) {
        const symbol = trade.symbol;
        if (this.currentCandles[symbol]) {
            this.currentCandles[symbol].volume += trade.quantity;
        }
    }

    async saveCandle(candleData) {
        try {
            const candle = new Candle({
                symbol: candleData.symbol,
                open: candleData.open,
                high: candleData.high,
                low: candleData.low,
                close: candleData.close,
                volume: candleData.volume,
                timestamp: new Date(candleData.startTime)
            });
            await candle.save();
            
            // Broadcast completed candle
            if (this.events) {
                this.events.emit('candle', candle);
            }
        } catch (err) {
            console.error('Error saving candle:', err);
        }
    }

    // Generate Order Book Depth Snapshot
    getDepthSnapshot(symbol) {
        const book = MatchingEngine.getOrderBook(symbol);
        return {
            symbol,
            bids: MatchingEngine.aggregateLevels(book.bids),
            asks: MatchingEngine.aggregateLevels(book.asks),
            timestamp: Date.now()
        };
    }
}

module.exports = new AnalyticsEngine();