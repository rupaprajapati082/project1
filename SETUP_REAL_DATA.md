# 🚀 Real-Time Market Data + AI Analysis Setup Guide

Your financial trading engine now supports **real-time market data** with **AI-powered analysis**!

---

## 📋 What's New

### ✅ You can now:
- ✨ Fetch **real-time stock prices** (Finnhub)
- ✨ Fetch **real-time crypto prices** (CoinGecko - free!)
- ✨ Get **AI trading signals** (BUY/SELL/HOLD)
- ✨ Analyze **market sentiment** from news
- ✨ Generate **price predictions** with AI
- ✨ Compare multiple assets with **AI insights**
- ✨ Mix **real data + simulator** for flexibility

---

## 🔑 Step 1: Get API Keys

### **Finnhub (Stocks)**
1. Go to https://finnhub.io/
2. Sign up for **FREE tier** (15 requests/min)
3. Copy your API key

### **Alpha Vantage (Technical Indicators)**
1. Go to https://www.alphavantage.co/
2. Sign up for **FREE tier** (5 requests/min)
3. Copy your API key

### **CoinGecko (Crypto) - OPTIONAL**
- NO API KEY NEEDED! Free public API
- Supports: BTC, ETH, BNB, XRP, etc.

### **OpenAI (AI Analysis)** 
1. Go to https://platform.openai.com/
2. Create account and add payment method
3. Go to API Keys → Create new secret key
4. Copy your API key

### **Alternative: Groq (Faster, Cheaper AI)**
1. Go to https://console.groq.com/
2. Create account and generate API key
3. Faster inference than OpenAI!

---

## 🔐 Step 2: Configure Environment Variables

### Create `.env` file in `/server` directory:

```bash
# Copy from .env.example and fill in your keys
MONGO_URI=mongodb://localhost:27017/real-finance
FINNHUB_KEY=your_finnhub_key_here
ALPHA_VANTAGE_KEY=your_alpha_vantage_key_here
OPENAI_KEY=your_openai_api_key_here
PORT=5000
NODE_ENV=development
```

### **For Windows Users:**
```powershell
# In PowerShell, you can set temporarily:
$env:OPENAI_KEY="your_key_here"
$env:FINNHUB_KEY="your_key_here"
```

---

## 🚀 Step 3: Start the Server

```bash
cd server
npm start
```

Expected output:
```
Connected to MongoDB
Server running on port 5000
```

---

## 📡 API Endpoints

### **1️⃣ Get Real Market Data + AI Signal**

```bash
GET http://localhost:5000/api/real-data/quote/AAPL
```

**Response:**
```json
{
  "symbol": "AAPL",
  "marketData": {
    "price": 175.43,
    "change24h": 2.5,
    "volume": 52000000,
    "high": 176.50,
    "low": 174.20
  },
  "technicalData": {
    "rsi": 65.2
  },
  "aiSignal": {
    "signal": "BUY",
    "confidence": 85,
    "entry_price": 175.00,
    "stop_loss": 173.00,
    "take_profit": 180.00,
    "reasoning": "RSI shows oversold conditions with strong trend",
    "risk_reward_ratio": 2.5
  }
}
```

### **2️⃣ Get Market Sentiment**

```bash
GET http://localhost:5000/api/real-data/market-sentiment
```

**Response:**
```json
{
  "overall_sentiment": "bullish",
  "confidence": 78,
  "summary": "Tech sector shows strong momentum"
}
```

### **3️⃣ Analyze Multiple Symbols**

```bash
POST http://localhost:5000/api/real-data/analyze
Content-Type: application/json

{
  "symbols": ["AAPL", "MSFT", "GOOGL", "BTC"]
}
```

### **4️⃣ Compare Two Assets**

```bash
GET http://localhost:5000/api/real-data/comparison/AAPL/MSFT
```

**Response:**
```json
{
  "comparison": {
    "AAPL": { /* marketData, technicalData, aiSignal */ },
    "MSFT": { /* marketData, technicalData, aiSignal */ }
  },
  "recommendation": "AAPL looks stronger (85% vs 72%)"
}
```

### **5️⃣ Hybrid Price Endpoint (Real + Simulator)**

```bash
GET http://localhost:5000/api/market/price/AAPL
```

Returns real data if available, falls back to simulator.

---

## 💻 Client Integration

### **React Example:**

```jsx
import { useEffect, useState } from 'react';

export function StockAnalysis({ symbol }) {
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`http://localhost:5000/api/real-data/quote/${symbol}`)
      .then(res => res.json())
      .then(data => {
        setAnalysis(data);
        setLoading(false);
      });
  }, [symbol]);

  if (loading) return <div>Loading analysis...</div>;

  const { marketData, aiSignal } = analysis;

  return (
    <div className="analysis">
      <h2>{symbol}</h2>
      <p>Price: ${marketData.price}</p>
      <p>Change: {marketData.change24h}%</p>
      
      <div className={`signal ${aiSignal.signal}`}>
        <strong>{aiSignal.signal}</strong> ({aiSignal.confidence}% confidence)
      </div>
      
      <p>Entry: ${aiSignal.entry_price}</p>
      <p>Stop Loss: ${aiSignal.stop_loss}</p>
      <p>Take Profit: ${aiSignal.take_profit}</p>
      
      <p>{aiSignal.reasoning}</p>
    </div>
  );
}
```

---

## 🔄 How It Works

### **Architecture Flow:**

```
User Request
    ↓
RealDataFetcher.js (Fetches market data)
    ↓
AIAnalysisService.js (Generates trading signals)
    ↓
API Route (Returns combined response)
    ↓
Client (Displays analysis)
```

### **Real Data Sources:**

| Source | What | Free? | Rate Limit |
|--------|------|-------|-----------|
| **Finnhub** | Stocks | ✅ | 15/min |
| **CoinGecko** | Crypto | ✅ | 10-50/min |
| **Alpha Vantage** | Tech Indicators | ✅ | 5/min |
| **OpenAI** | AI Analysis | ❌ | Based on plan |

### **Caching:**
- Market data: Cached for 60 seconds
- Technical indicators: Cached for 5 minutes
- Prevents rate limit issues!

---

## 🧠 AI Model Configuration

### **Switch between OpenAI models:**

```javascript
// In AIAnalysisService.js, change model:
model: 'gpt-4'        // Most powerful, expensive
model: 'gpt-3.5-turbo' // Fast, cheap (default)
model: 'gpt-3.5'      // Older, cheaper
```

### **Estimated Costs (OpenAI):**
- gpt-3.5-turbo: ~$0.0005 per request
- 100 requests/day = ~$0.05/day
- 3000 requests/month = ~$1.50/month

---

## ⚡ Advanced Usage

### **1. Create Custom Trading Rules**

```javascript
const { aiSignal } = await fetch(`/api/real-data/quote/${symbol}`).then(r => r.json());

if (aiSignal.signal === 'BUY' && aiSignal.confidence > 80) {
    // Place aggressive order
    placeOrder({ symbol, quantity: 100, type: 'market' });
} else if (aiSignal.signal === 'SELL') {
    // Place sell order
    placeOrder({ symbol, quantity: 100, side: 'sell' });
}
```

### **2. Monitor Multiple Assets with Alerts**

```javascript
const watchList = ['AAPL', 'MSFT', 'TSLA', 'BTC'];

setInterval(async () => {
    const results = await fetch('/api/real-data/analyze', {
        method: 'POST',
        body: JSON.stringify({ symbols: watchList })
    }).then(r => r.json());

    results.analyses.forEach(({ symbol, aiSignal }) => {
        if (aiSignal.signal === 'BUY' && aiSignal.confidence > 85) {
            sendNotification(`🟢 BUY SIGNAL: ${symbol}`);
        }
    });
}, 60000); // Check every minute
```

### **3. Risk Management with AI**

```javascript
const signal = aiSignal;
const riskPerTrade = accountSize * 0.02; // 2% risk

const positionSize = riskPerTrade / 
    (signal.entry_price - signal.stop_loss);

console.log(`Safe position size: ${positionSize} units`);
```

---

## 🐛 Troubleshooting

### **"vite is not recognized"** (Client)
```bash
cd client
npm install
```

### **"Cannot find module 'axios'"** (Server)
```bash
cd server
npm install axios
```

### **"API Key invalid"** (Real Data)
- Check `.env` file has correct keys
- Restart server after changing `.env`
- Verify key is not expired/revoked

### **"Rate limit exceeded"**
- Built-in caching helps!
- Check API service limits
- Consider upgrading tier

### **"AI API timeout"**
- OpenAI can be slow on free tier
- Use Groq for faster responses
- Add retry logic in production

---

## 📊 Supported Assets

### **Stocks**
- Any US stock: AAPL, MSFT, TSLA, GOOGL, etc.

### **Crypto** (No API key needed!)
- BTC, ETH, BNB, XRP, DOGE, etc.

### **Commodities**
- GOLD, OIL, etc. (via Alpha Vantage)

---

## 🎯 Next Steps

1. ✅ Get API keys
2. ✅ Create `.env` file
3. ✅ Start server: `npm start`
4. ✅ Test endpoint: `http://localhost:5000/api/real-data/quote/AAPL`
5. ✅ Build UI components with real data
6. ✅ Create trading strategies with AI signals

---

## 📚 Resources

- **Finnhub Docs:** https://finnhub.io/docs/api
- **CoinGecko Docs:** https://www.coingecko.com/api/documentation
- **OpenAI Docs:** https://platform.openai.com/docs
- **Alpha Vantage:** https://www.alphavantage.co/documentation/

---

**Happy Trading! 🚀**
