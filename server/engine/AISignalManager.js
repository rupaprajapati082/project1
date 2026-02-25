const AiSignal = require('../models/AiSignal');
const MarketSimulator = require('./MarketSimulator');
const RealDataFetcher = require('./RealDataFetcher');
const AIAnalysisService = require('./AIAnalysisService');

class AISignalManager {
    constructor() {
        this.intervalId = null;
        this.intervalMs = 60 * 1000; // default 1 minute
        this.io = null;
    }

    async generateAndSaveForSymbol(symbol) {
        try {
            // Prefer simulator data (fast & no external keys). If not available, try real fetcher.
            const sim = MarketSimulator.symbols[symbol];
            let marketData = null;
            if (sim) {
                marketData = {
                    symbol,
                    price: sim.price,
                    high: sim.price, low: sim.price,
                    volume: null,
                    source: 'simulator'
                };
            } else {
                // Try RealDataFetcher
                const isCrypto = ['BTC','ETH','BNB','XRP'].includes(symbol.toUpperCase());
                marketData = isCrypto ? await RealDataFetcher.getCryptoPrice(symbol) : await RealDataFetcher.getStockPrice(symbol);
                if (marketData && marketData.data) marketData = marketData.data || marketData;
            }

            if (!marketData) return null;

            // Try to fetch technical data if available (best-effort)
            let technical = null;
            try { technical = await RealDataFetcher.getTechnicalIndicators(symbol); } catch (e) { technical = null; }

            // Run AI analysis pipeline
            const result = await AIAnalysisService.runAnalysisPipeline(symbol, marketData, technical);
            if (!result || !result.aiSignal) return null;

            const ai = result.aiSignal;
            const doc = await AiSignal.create({
                symbol,
                signal: (ai.type || ai.signal || 'HOLD').toUpperCase(),
                confidence: ai.confidence ?? ai.confidence_score ?? 0,
                timeframe: ai.timeframe || '1h',
                entry_price: ai.entry_price ?? ai.entry ?? marketData.price,
                take_profit: ai.take_profit ?? ai.target ?? ai.forecast_price ?? 0,
                stop_loss: ai.stop_loss ?? ai.sl ?? 0,
                reasoning: ai.reasoning || ai.reasons || JSON.stringify(ai.pipeline_trace || {}),
                status: ai.risk_assessment?.status || 'Active',
                raw: ai,
                generatedAt: new Date()
            });

            // Emit via socket if available
            if (this.io) {
                this.io.emit('ai-signal-update', { symbol, signal: doc });
            }

            return doc;
        } catch (err) {
            console.error('AISignalManager.generateAndSaveForSymbol error:', err.message);
            return null;
        }
    }

    async runOnceForAll() {
        const symbols = Object.keys(MarketSimulator.symbols || {});
        for (const s of symbols) {
            await this.generateAndSaveForSymbol(s);
        }
    }

    start(io, intervalMs = 60 * 1000) {
        this.io = io;
        this.intervalMs = intervalMs;
        if (this.intervalId) clearInterval(this.intervalId);
        // Run immediately then on interval
        this.runOnceForAll().catch(e => console.error(e));
        this.intervalId = setInterval(() => this.runOnceForAll().catch(e => console.error(e)), this.intervalMs);
        console.log('AISignalManager started, interval:', this.intervalMs);
    }

    stop() {
        if (this.intervalId) clearInterval(this.intervalId);
        this.intervalId = null;
    }
}

module.exports = new AISignalManager();
