const axios = require('axios');

/**
 * Fetches real-time market data from various APIs
 */
class RealDataFetcher {
    constructor() {
        // You need to add these to your .env file
        this.ALPHA_VANTAGE_KEY = process.env.ALPHA_VANTAGE_KEY;
        this.FINNHUB_KEY = process.env.FINNHUB_KEY;
        this.COINGECKO_KEY = process.env.COINGECKO_KEY; // Free tier available
        this.OPENAI_KEY = process.env.OPENAI_KEY;
        
        this.cache = {}; // Cache to avoid rate limits
        this.cacheExpiry = 60000; // 1 minute cache
    }

    /**
     * Get stock price from Finnhub (faster than Alpha Vantage)
     */
    async getStockPrice(symbol) {
        try {
            if (this.isInCache(symbol)) {
                return this.cache[symbol];
            }

            const response = await axios.get('https://finnhub.io/api/v1/quote', {
                params: {
                    symbol: symbol,
                    token: this.FINNHUB_KEY
                },
                timeout: 5000
            });

            const data = {
                symbol: symbol,
                price: response.data.c, // current price
                high: response.data.h,
                low: response.data.l,
                open: response.data.o,
                change: response.data.d,
                changePercent: response.data.dp,
                timestamp: new Date(),
                source: 'finnhub'
            };

            this.cache[symbol] = { data, expiry: Date.now() + this.cacheExpiry };
            return data;
        } catch (error) {
            console.error(`Error fetching stock ${symbol}:`, error.message);
            return null;
        }
    }

    /**
     * Get crypto price from CoinGecko (free, no API key needed)
     */
    async getCryptoPrice(symbol) {
        try {
            if (this.isInCache(symbol)) {
                return this.cache[symbol];
            }

            const cryptoIds = {
                'BTC': 'bitcoin',
                'ETH': 'ethereum',
                'BNB': 'binancecoin',
                'XRP': 'ripple'
            };

            const coinId = cryptoIds[symbol] || symbol.toLowerCase();
            const response = await axios.get(
                `https://api.coingecko.com/api/v3/simple/price?ids=${coinId}&vs_currencies=usd&include_market_cap=true&include_24hr_vol=true&include_24hr_change=true`,
                { timeout: 5000 }
            );

            const priceData = response.data[coinId];
            const data = {
                symbol: symbol,
                price: priceData.usd,
                marketCap: priceData.usd_market_cap,
                volume24h: priceData.usd_24h_vol,
                change24h: priceData.usd_24h_change,
                timestamp: new Date(),
                source: 'coingecko'
            };

            this.cache[symbol] = { data, expiry: Date.now() + this.cacheExpiry };
            return data;
        } catch (error) {
            console.error(`Error fetching crypto ${symbol}:`, error.message);
            return null;
        }
    }

    /**
     * Get AI-powered market analysis
     */
    async getAIAnalysis(symbol, priceData) {
        try {
            const prompt = `
Analyze this market data for ${symbol}:
- Current Price: $${priceData.price}
- 24h Change: ${priceData.changePercent || priceData.change24h}%
- Volume: ${priceData.volume24h || 'N/A'}

Provide a brief trading signal:
1. Signal (BUY/SELL/HOLD)
2. Confidence (0-100%)
3. Brief reasoning (1 sentence)

Format as JSON: {"signal": "BUY", "confidence": 85, "reason": "..."}
`;

            const response = await axios.post(
                'https://api.openai.com/v1/chat/completions',
                {
                    model: 'gpt-3.5-turbo',
                    messages: [{ role: 'user', content: prompt }],
                    temperature: 0.7,
                    max_tokens: 150
                },
                {
                    headers: {
                        'Authorization': `Bearer ${this.OPENAI_KEY}`,
                        'Content-Type': 'application/json'
                    },
                    timeout: 10000
                }
            );

            const content = response.data.choices[0].message.content;
            const jsonMatch = content.match(/\{.*\}/s);
            
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
            
            return null;
        } catch (error) {
            console.error('AI Analysis Error:', error.message);
            return null;
        }
    }

    /**
     * Get technical indicators from Alpha Vantage
     */
    async getTechnicalIndicators(symbol) {
        try {
            if (this.isInCache(`technical_${symbol}`)) {
                return this.cache[`technical_${symbol}`];
            }

            // RSI (Relative Strength Index)
            const rsiResponse = await axios.get('https://www.alphavantage.co/query', {
                params: {
                    function: 'RSI',
                    symbol: symbol,
                    interval: 'daily',
                    time_period: 14,
                    apikey: this.ALPHA_VANTAGE_KEY
                },
                timeout: 5000
            });

            const technicalData = {
                symbol: symbol,
                rsi: rsiResponse.data.Technical_Analysis?.RSI?.[0]?.RSI || null,
                timestamp: new Date(),
                source: 'alphavantage'
            };

            this.cache[`technical_${symbol}`] = { 
                data: technicalData, 
                expiry: Date.now() + (this.cacheExpiry * 5) 
            };
            
            return technicalData;
        } catch (error) {
            console.error('Technical Indicators Error:', error.message);
            return null;
        }
    }

    isInCache(key) {
        if (!this.cache[key]) return false;
        if (Date.now() > this.cache[key].expiry) {
            delete this.cache[key];
            return false;
        }
        return true;
    }

    getCachedData(key) {
        return this.cache[key]?.data || null;
    }
}

module.exports = new RealDataFetcher();
