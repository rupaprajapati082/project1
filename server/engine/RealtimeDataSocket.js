const RealDataFetcher = require('./RealDataFetcher');
const AIAnalysisService = require('./AIAnalysisService');

/**
 * Handles WebSocket connections for real-time data streaming
 */
class RealtimeDataSocket {
    constructor(io) {
        this.io = io;
        this.subscriptions = {}; // { symbol: { socket1, socket2, ... } }
        this.updateIntervals = {}; // { symbol: intervalId }
    }

    setupSocketHandlers() {
        this.io.on('connection', (socket) => {
            console.log('📊 Real-time data client connected:', socket.id);

            // Subscribe to real-time data for a symbol
            socket.on('subscribe-real-data', async (symbol) => {
                await this.subscribeToSymbol(symbol, socket);
            });

            // Unsubscribe from a symbol
            socket.on('unsubscribe-real-data', (symbol) => {
                this.unsubscribeFromSymbol(symbol, socket);
            });

            // Request AI analysis on demand
            socket.on('request-analysis', async (symbol) => {
                await this.sendAnalysis(symbol, socket);
            });

            // Request market sentiment
            socket.on('request-sentiment', async () => {
                await this.sendSentiment(socket);
            });

            socket.on('disconnect', () => {
                // Cleanup subscriptions
                for (const symbol in this.subscriptions) {
                    this.unsubscribeFromSymbol(symbol, socket);
                }
                console.log('⚠️ Client disconnected:', socket.id);
            });
        });
    }

    async subscribeToSymbol(symbol, socket) {
        try {
            console.log(`✅ Client ${socket.id} subscribed to ${symbol}`);

            // Initialize subscription map
            if (!this.subscriptions[symbol]) {
                this.subscriptions[symbol] = new Set();
            }
            this.subscriptions[symbol].add(socket);

            // Send immediate data
            await this.broadcastSymbolData(symbol);

            // Start periodic updates if not already running
            if (!this.updateIntervals[symbol]) {
                this.startPeriodicUpdates(symbol);
            }

            socket.emit('subscription-confirmed', { symbol });

        } catch (error) {
            socket.emit('error', { message: error.message });
        }
    }

    unsubscribeFromSymbol(symbol, socket) {
        if (this.subscriptions[symbol]) {
            this.subscriptions[symbol].delete(socket);
            console.log(`❌ Client ${socket.id} unsubscribed from ${symbol}`);

            // Stop updates if no more subscribers
            if (this.subscriptions[symbol].size === 0) {
                if (this.updateIntervals[symbol]) {
                    clearInterval(this.updateIntervals[symbol]);
                    delete this.updateIntervals[symbol];
                }
                delete this.subscriptions[symbol];
            }
        }
    }

    async broadcastSymbolData(symbol) {
        try {
            const isCrypto = ['BTC', 'ETH', 'BNB', 'XRP'].includes(symbol.toUpperCase());

            // Fetch real data
            const marketData = isCrypto
                ? await RealDataFetcher.getCryptoPrice(symbol)
                : await RealDataFetcher.getStockPrice(symbol);

            if (!marketData) return;

            // Fetch technical data
            const technicalData = !isCrypto
                ? await RealDataFetcher.getTechnicalIndicators(symbol)
                : null;

            // Get AI signal
            const aiSignal = await AIAnalysisService.generateTradingSignal(
                symbol,
                marketData,
                technicalData
            );

            // Broadcast to all subscribers
            if (this.subscriptions[symbol]) {
                this.subscriptions[symbol].forEach(socket => {
                    socket.emit('real-data-update', {
                        symbol,
                        marketData,
                        technicalData,
                        aiSignal,
                        timestamp: new Date(),
                        source: 'real-time'
                    });
                });
            }

        } catch (error) {
            console.error(`Error broadcasting ${symbol}:`, error.message);
        }
    }

    async sendAnalysis(symbol, socket) {
        try {
            const isCrypto = ['BTC', 'ETH', 'BNB', 'XRP'].includes(symbol.toUpperCase());

            const marketData = isCrypto
                ? await RealDataFetcher.getCryptoPrice(symbol)
                : await RealDataFetcher.getStockPrice(symbol);

            if (!marketData) {
                socket.emit('analysis-error', { message: 'Could not fetch data' });
                return;
            }

            const technicalData = !isCrypto
                ? await RealDataFetcher.getTechnicalIndicators(symbol)
                : null;

            const aiSignal = await AIAnalysisService.generateTradingSignal(
                symbol,
                marketData,
                technicalData
            );

            socket.emit('analysis-result', {
                symbol,
                marketData,
                aiSignal,
                technicalData,
                timestamp: new Date()
            });

        } catch (error) {
            socket.emit('analysis-error', { message: error.message });
        }
    }

    async sendSentiment(socket) {
        try {
            const headlines = [
                'Federal Reserve announces policy decision',
                'Tech sector shows recovery signs',
                'Global markets react to economic data',
                'Energy prices surge amid supply concerns',
                'AI companies report strong earnings'
            ];

            const sentiment = await AIAnalysisService.getMarketSentiment(headlines);

            socket.emit('sentiment-result', {
                headlines,
                sentiment,
                timestamp: new Date()
            });

        } catch (error) {
            socket.emit('sentiment-error', { message: error.message });
        }
    }

    startPeriodicUpdates(symbol) {
        // Update every 30 seconds
        this.updateIntervals[symbol] = setInterval(async () => {
            await this.broadcastSymbolData(symbol);
        }, 30000);

        console.log(`⏱️ Started periodic updates for ${symbol}`);
    }
}

module.exports = RealtimeDataSocket;
