const express = require('express');
const router = express.Router();
const RealDataFetcher = require('../engine/RealDataFetcher');
const AIAnalysisService = require('../engine/AIAnalysisService');

/**
 * GET /api/real-data/quote/:symbol
 * Get real-time market data with AI analysis
 */
router.get('/quote/:symbol', async (req, res) => {
    try {
        const { symbol } = req.params;
        const isCrypto = ['BTC', 'ETH', 'BNB', 'XRP'].includes(symbol.toUpperCase());

        // Fetch real market data
        const marketData = isCrypto
            ? await RealDataFetcher.getCryptoPrice(symbol.toUpperCase())
            : await RealDataFetcher.getStockPrice(symbol.toUpperCase());

        if (!marketData) {
            return res.status(404).json({ 
                error: 'Could not fetch data for symbol',
                symbol 
            });
        }

        // Fetch technical indicators (stocks only)
        let technicalData = null;
        if (!isCrypto) {
            technicalData = await RealDataFetcher.getTechnicalIndicators(symbol.toUpperCase());
        }

        // Get AI trading signal
        const aiSignal = await AIAnalysisService.generateTradingSignal(
            symbol,
            marketData,
            technicalData
        );

        // Return combined response
        res.json({
            symbol: symbol.toUpperCase(),
            marketData,
            technicalData,
            aiSignal,
            fetchedAt: new Date(),
            source: `real-time (${marketData.source})`
        });

    } catch (error) {
        console.error('Real data quote error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/real-data/market-sentiment
 * Get overall market sentiment from news
 */
router.get('/market-sentiment', async (req, res) => {
    try {
        const headlines = [
            'Apple reports strong Q4 earnings',
            'Tech sector faces regulatory headwinds',
            'Oil prices spike amid geopolitical tensions',
            'Federal Reserve signals rate cuts ahead',
            'New AI breakthroughs boost tech stocks'
        ];

        const sentiment = await AIAnalysisService.getMarketSentiment(headlines);

        res.json({
            headlines,
            sentiment,
            analyzedAt: new Date()
        });

    } catch (error) {
        console.error('Market sentiment error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/real-data/analyze
 * Analyze multiple symbols with AI
 */
router.post('/analyze', async (req, res) => {
    try {
        const { symbols } = req.body;

        if (!symbols || !Array.isArray(symbols)) {
            return res.status(400).json({ error: 'symbols array required' });
        }

        const analyses = await Promise.all(
            symbols.map(async (symbol) => {
                const isCrypto = ['BTC', 'ETH', 'BNB', 'XRP'].includes(symbol.toUpperCase());
                
                const marketData = isCrypto
                    ? await RealDataFetcher.getCryptoPrice(symbol)
                    : await RealDataFetcher.getStockPrice(symbol);

                if (!marketData) return { symbol, error: 'Could not fetch data' };

                const technicalData = !isCrypto 
                    ? await RealDataFetcher.getTechnicalIndicators(symbol)
                    : null;

                const aiSignal = await AIAnalysisService.generateTradingSignal(
                    symbol,
                    marketData,
                    technicalData
                );

                return {
                    symbol,
                    marketData,
                    technicalData,
                    aiSignal
                };
            })
        );

        res.json({
            analyses,
            count: analyses.length,
            analyzedAt: new Date()
        });

    } catch (error) {
        console.error('Batch analysis error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/real-data/comparison/:symbol1/:symbol2
 * Compare two assets with AI insights
 */
router.get('/comparison/:symbol1/:symbol2', async (req, res) => {
    try {
        const { symbol1, symbol2 } = req.params;

        const getAssetData = async (symbol) => {
            const isCrypto = ['BTC', 'ETH', 'BNB', 'XRP'].includes(symbol.toUpperCase());
            const marketData = isCrypto
                ? await RealDataFetcher.getCryptoPrice(symbol)
                : await RealDataFetcher.getStockPrice(symbol);
            
            const technicalData = !isCrypto
                ? await RealDataFetcher.getTechnicalIndicators(symbol)
                : null;

            const aiSignal = await AIAnalysisService.generateTradingSignal(
                symbol,
                marketData,
                technicalData
            );

            return { marketData, technicalData, aiSignal };
        };

        const [asset1, asset2] = await Promise.all([
            getAssetData(symbol1),
            getAssetData(symbol2)
        ]);

        res.json({
            comparison: {
                [symbol1.toUpperCase()]: asset1,
                [symbol2.toUpperCase()]: asset2
            },
            recommendation: asset1.aiSignal.confidence > asset2.aiSignal.confidence 
                ? `${symbol1.toUpperCase()} looks stronger`
                : `${symbol2.toUpperCase()} looks stronger`,
            comparedAt: new Date()
        });

    } catch (error) {
        console.error('Comparison error:', error);
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
