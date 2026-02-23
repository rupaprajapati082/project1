const axios = require('axios');

/**
 * AI-powered market analysis and trading signals
 */
class AIAnalysisService {
    constructor() {
        this.OPENAI_KEY = process.env.OPENAI_KEY;
        this.GROQ_KEY = process.env.GROQ_KEY; // Alternative: faster, cheaper
        this.analysisCache = {};
    }

    /**
     * Get AI trading signal for a symbol
     */
    async generateTradingSignal(symbol, marketData, technicalData) {
        try {
            const prompt = this.buildPrompt(symbol, marketData, technicalData);

            // Using OpenAI (you can switch to Groq for faster results)
            const response = await axios.post(
                'https://api.openai.com/v1/chat/completions',
                {
                    model: 'gpt-3.5-turbo',
                    messages: [
                        {
                            role: 'system',
                            content: 'You are an expert financial analyst. Provide analysis in JSON format only.'
                        },
                        {
                            role: 'user',
                            content: prompt
                        }
                    ],
                    temperature: 0.5,
                    max_tokens: 300
                },
                {
                    headers: {
                        'Authorization': `Bearer ${this.OPENAI_KEY}`,
                        'Content-Type': 'application/json'
                    },
                    timeout: 15000
                }
            );

            const content = response.data.choices[0].message.content;
            
            try {
                // Extract JSON from response
                const jsonMatch = content.match(/\{[\s\S]*\}/);
                if (jsonMatch) {
                    return JSON.parse(jsonMatch[0]);
                }
            } catch (e) {
                console.error('JSON parse error:', e);
                return this.createDefaultSignal('HOLD', 50);
            }

        } catch (error) {
            console.error('AI Signal Generation Error:', error.message);
            return this.createDefaultSignal('HOLD', 40);
        }
    }

    /**
     * Get market sentiment analysis
     */
    async getMarketSentiment(newsHeadlines) {
        try {
            const headlineText = newsHeadlines.map(n => n.msg || n).join('\n- ');
            
            const prompt = `Analyze the sentiment of these market headlines:
- ${headlineText}

Return JSON with:
{
  "overall_sentiment": "bullish|bearish|neutral",
  "confidence": 0-100,
  "summary": "brief summary"
}`;

            const response = await axios.post(
                'https://api.openai.com/v1/chat/completions',
                {
                    model: 'gpt-3.5-turbo',
                    messages: [{ role: 'user', content: prompt }],
                    temperature: 0.3,
                    max_tokens: 150
                },
                {
                    headers: {
                        'Authorization': `Bearer ${this.OPENAI_KEY}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            const content = response.data.choices[0].message.content;
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
            return { overall_sentiment: 'neutral', confidence: 50 };

        } catch (error) {
            console.error('Sentiment Analysis Error:', error.message);
            return { overall_sentiment: 'neutral', confidence: 0 };
        }
    }

    /**
     * Get price prediction
     */
    async predictPrice(symbol, historicalData) {
        try {
            const dataPoints = historicalData.slice(-20).map(d => d.price).join(', ');
            
            const prompt = `Based on these last 20 price points: [${dataPoints}]
For symbol ${symbol}, predict:
{
  "predicted_direction": "up|down|sideways",
  "predicted_price_range": {"low": X, "high": Y},
  "timeframe": "1h|4h|1d",
  "confidence": 0-100,
  "reasoning": "brief reason"
}`;

            const response = await axios.post(
                'https://api.openai.com/v1/chat/completions',
                {
                    model: 'gpt-3.5-turbo',
                    messages: [{ role: 'user', content: prompt }],
                    temperature: 0.6,
                    max_tokens: 200
                },
                {
                    headers: {
                        'Authorization': `Bearer ${this.OPENAI_KEY}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            const content = response.data.choices[0].message.content;
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
            return null;

        } catch (error) {
            console.error('Price Prediction Error:', error.message);
            return null;
        }
    }

    buildPrompt(symbol, marketData, technicalData) {
        return `Analyze ${symbol} and provide a trading signal.

Market Data:
- Current Price: $${marketData.price}
- 24h Change: ${marketData.change24h || marketData.changePercent}%
- Volume: ${marketData.volume24h || marketData.volume || 'N/A'}
- High: $${marketData.high || 'N/A'}
- Low: $${marketData.low || 'N/A'}

Technical Data:
- RSI: ${technicalData?.rsi || 'N/A'}

Provide analysis in this JSON format:
{
  "signal": "BUY|SELL|HOLD",
  "confidence": 0-100,
  "entry_price": expected entry price,
  "stop_loss": recommended stop loss,
  "take_profit": recommended take profit,
  "reasoning": "brief explanation",
  "risk_reward_ratio": X
}`;
    }

    createDefaultSignal(signal, confidence) {
        return {
            signal,
            confidence,
            entry_price: 0,
            stop_loss: 0,
            take_profit: 0,
            reasoning: 'Insufficient data for analysis',
            risk_reward_ratio: 1
        };
    }
}

module.exports = new AIAnalysisService();
