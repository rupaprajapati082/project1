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
     * Run the full 7-step AI Analysis Pipeline
     * Market Data -> Preprocessing -> Feature Engineering -> AI Model -> Signal -> Risk Check -> Action -> Feedback
     */
    async runAnalysisPipeline(symbol, rawMarketData, rawTechnicalData, userPortfolio = null) {
        console.log(`Starting AI Pipeline for ${symbol}...`);

        // 1. Preprocessing
        const cleanData = this.preprocessData(rawMarketData, rawTechnicalData);

        // 2. Feature Engineering
        const features = this.extractFeatures(cleanData);

        // 3. AI Model
        const prediction = await this.runAIModel(symbol, features);

        // 4. Signal Generation
        const signal = this.generateSignal(prediction, cleanData.price);

        // 5. Risk Check
        const riskAssessment = this.checkRisk(signal, userPortfolio, cleanData.price);

        // 6. Action Formulation
        const action = this.formulateAction(signal, riskAssessment);

        // 7. Feedback Loop (Simulated for immediate response)
        const feedback = this.simulateFeedback(action, cleanData.price);

        return {
            symbol,
            marketData: cleanData,
            aiSignal: {
                ...signal,
                risk_assessment: riskAssessment,
                recommended_action: action,
                pipeline_trace: {
                    preprocessing: "Normalized & Cleaned",
                    features: Object.keys(features),
                    model: "GPT-3.5-Turbo (Financial Analyst Persona)",
                    risk_check: riskAssessment.status,
                    feedback: feedback.message
                }
            }
        };
    }

    preprocessData(marketData, technicalData) {
        // Clean and normalize data
        return {
            price: parseFloat(marketData.price || 0),
            volume: parseFloat(marketData.volume || marketData.volume24h || 0),
            change: parseFloat(marketData.change24h || marketData.changePercent || 0),
            rsi: technicalData?.rsi ? parseFloat(technicalData.rsi) : 50, // Default neutral
            high: parseFloat(marketData.high || 0),
            low: parseFloat(marketData.low || 0),
            source: marketData.source || 'unknown'
        };
    }

    extractFeatures(data) {
        // Create derived features for the model
        return {
            ...data,
            trend_strength: Math.abs(data.change),
            volatility_proxy: (data.high - data.low) / data.price,
            rsi_divergence: data.rsi - 50, // Deviation from neutral
            volume_surge: data.volume > 1000000 // Simple threshold
        };
    }

    async runAIModel(symbol, features) {
        // Reuse existing OpenAI logic but with enriched features
        const prompt = `Analyze ${symbol} based on these features:
Price: ${features.price}
Change: ${features.change}%
RSI: ${features.rsi}
Volatility: ${(features.volatility_proxy * 100).toFixed(2)}%
Trend Strength: ${features.trend_strength.toFixed(2)}

Return JSON:
{
  "sentiment": "bullish|bearish|neutral",
  "confidence": 0-100,
  "reasoning": "brief logic",
  "forecast_price": number
}`;

        try {
             const response = await axios.post(
                'https://api.openai.com/v1/chat/completions',
                {
                    model: 'gpt-3.5-turbo',
                    messages: [
                        { role: 'system', content: 'You are an algorithmic trading model. Output JSON only.' },
                        { role: 'user', content: prompt }
                    ],
                    temperature: 0.3,
                    max_tokens: 150
                },
                {
                    headers: { 'Authorization': `Bearer ${this.OPENAI_KEY}`, 'Content-Type': 'application/json' },
                    timeout: 10000
                }
            );
            const content = response.data.choices[0].message.content;
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            return jsonMatch ? JSON.parse(jsonMatch[0]) : { sentiment: 'neutral', confidence: 50, reasoning: 'Model parse error' };
        } catch (e) {
            console.error('AI Model Error:', e.message);
            return { sentiment: 'neutral', confidence: 0, reasoning: 'Model connection failed' };
        }
    }

    generateSignal(prediction, currentPrice) {
        // Convert model output to standardized signal
        let type = 'HOLD';
        if (prediction.sentiment === 'bullish' && prediction.confidence > 60) type = 'BUY';
        if (prediction.sentiment === 'bearish' && prediction.confidence > 60) type = 'SELL';

        return {
            signal: type, // Legacy support
            type: type,
            confidence: prediction.confidence,
            reasoning: prediction.reasoning,
            entry_price: currentPrice,
            // Simple ATR-like targets (mock)
            stop_loss: type === 'BUY' ? currentPrice * 0.98 : currentPrice * 1.02,
            take_profit: type === 'BUY' ? currentPrice * 1.05 : currentPrice * 0.95
        };
    }

    checkRisk(signal, portfolio, currentPrice) {
        // Risk Management Logic
        const risk = {
            status: 'APPROVED',
            warnings: [],
            max_quantity: 100 // Default limit
        };

        if (signal.confidence < 50) {
            risk.status = 'REJECTED';
            risk.warnings.push('Low confidence signal');
        }

        if (signal.type === 'BUY' && currentPrice > 100000) {
            risk.warnings.push('High asset price - check balance');
        }

        // Volatility check (mock)
        if (Math.abs(signal.entry_price - signal.stop_loss) / signal.entry_price > 0.1) {
             risk.warnings.push('High Volatility: Wide Stop Loss required');
        }

        return risk;
    }

    formulateAction(signal, risk) {
        if (risk.status === 'REJECTED') {
            return { action: 'WAIT', quantity: 0, reason: risk.warnings.join(', ') };
        }

        return {
            action: signal.type,
            order_type: 'MARKET',
            suggested_quantity: risk.max_quantity, // Simplified
            stop_loss: signal.stop_loss,
            take_profit: signal.take_profit,
            risk_reward_ratio: Math.abs((signal.take_profit - signal.entry_price) / (signal.entry_price - signal.stop_loss)).toFixed(2)
        };
    }

    simulateFeedback(action, price) {
        // In a real system, this would come from post-trade analysis
        // Here we simulate "What if we took this trade?"
        return {
            message: "Feedback loop initialized. Trade outcome will be tracked.",
            tracking_id: Math.random().toString(36).substring(7),
            status: "active"
        };
    }

    /**
     * Get AI trading signal for a symbol
     */
    async generateTradingSignal(symbol, marketData, technicalData) {
        // Forward to new pipeline for backward compatibility
        const result = await this.runAnalysisPipeline(symbol, marketData, technicalData);
        return result.aiSignal;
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
