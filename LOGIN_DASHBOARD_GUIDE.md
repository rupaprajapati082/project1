# 🔐 Login & Dashboard System - User Guide

Your Real Finance platform now has a **complete authentication system** with a beautiful dashboard!

---

## 🎯 What's New

### ✅ **User Authentication**
- Create new account (Sign Up)
- Login with email & password
- Persistent login (saved in localStorage)
- Session management with tokens

### ✅ **Beautiful Dashboard**
- Shows user portfolio & positions
- Real-time market ticker
- AI trading signals for selected assets
- Live price charts
- Order book & recent trades
- Market news feed
- Buy/Sell order placement

---

## 🚀 How to Use

### **Step 1: Start the Server**

```bash
cd server
npm start
```

Expected output:
```
Connected to MongoDB
Server running on port 5001
```

### **Step 2: Start the Client**

```bash
cd client
npm run dev
```

Expected output:
```
Local: http://localhost:5173
```

### **Step 3: Access the Platform**

Open in browser: **http://localhost:5173**

---

## 👤 Login Options

### **Option 1: Create New Account**

1. Click **"Sign Up"** button
2. Fill in:
   - Email: `your@email.com`
   - Username: `Your Name`
   - Password: `YourPassword123`
3. Click **"Create Account"**
4. You'll be logged in & dashboard opens

### **Option 2: Use Demo Account**

Account credentials shown on login page:
- **Email:** `demo@example.com`
- **Password:** `demo123`

Click **"Login"** and use demo credentials.

### **Option 3: API Demo Login** (for testing)

```bash
curl -X POST http://localhost:5001/api/auth/demo-login \
  -H "Content-Type: application/json"
```

Returns:
```json
{
  "token": "...",
  "user": {
    "_id": "...",
    "email": "demo@example.com",
    "username": "Demo Trader",
    "balance": 500000
  }
}
```

---

## 📊 Dashboard Features

### **Left Sidebar - Market Overview**

Shows all available trading symbols:
- **Ticker:** Stock/crypto symbol
- **Price:** Current market price
- **Change:** Percentage change with indicator 📈📉
- **Click:** Select symbol to analyze

Your open positions listed below with:
- Symbol
- Quantity held
- Unrealized P&L (Profit/Loss)

### **Center - Trading Analysis**

#### **Current Price Card**
- Selected symbol & live price
- Real-time updates every 5 seconds

#### **AI Signal Card** (Main feature!)
Shows AI-powered trading recommendation:
- **Signal:** BUY 🟢 / SELL 🔴 / HOLD 🟡
- **Confidence:** % confidence in signal (0-100%)
- **Entry Price:** Recommended buy price
- **Stop Loss:** Where to exit if wrong (protect capital)
- **Take Profit:** Where to take profits
- **Risk:Reward:** Ratio (e.g., 1:2.5)
- **Analysis:** AI reasoning for the signal

#### **Chart Section**
- TradingView-style candlestick chart
- Shows historical price movement
- Supports different timeframes

#### **Order Book & Recent Trades**
- Current buy/sell orders (bids/asks)
- Recent executed trades
- Market depth visualization

### **Right Sidebar - Market News**
- Latest market headlines
- News sentiment analysis
- Real-time updates

### **Top Right - User Info**
- Username
- Account balance
- Logout button

---

## 🎯 Trading Workflow

### **Example: Buy Apple Stock**

1. **Login** with your credentials
2. **Select** "AAPL" from market ticker (left sidebar)
3. **Read** AI signal in center card
   - If signal is BUY with >80% confidence ✅
4. **Check** entry price, stop loss, take profit
5. **Click** "💳 Buy AAPL" button
6. **Confirm** quantity and order type
7. **Execute** order
8. **Monitor** position in left sidebar
9. **Exit** when take profit or stop loss hits

---

## 🔑 API Endpoints

### **Authentication**

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/auth/register` | POST | Create new account |
| `/api/auth/login` | POST | Login to account |
| `/api/auth/demo-login` | POST | Quick demo access |
| `/api/auth/verify` | POST | Verify token |

### **User Data**

```bash
GET /api/users/:userId/portfolio
Headers: Authorization: Bearer <token>
```

Returns user balance, positions, and open orders.

### **Market Data**

```bash
GET /api/market/ticker
```

Returns all symbol prices.

### **Trading**

```bash
POST /api/orders
Body: { symbol, side, type, price, quantity, userId }
```

Places a new trading order.

---

## 💻 Code Structure

```
client/src/
├── components/
│   ├── Login.jsx              ← Login form
│   ├── Login.css              ← Login styling
│   ├── Dashboard.jsx          ← Main dashboard
│   ├── Dashboard.css          ← Dashboard styling
│   ├── TradingViewChart.jsx   ← Price chart
│   ├── OrderBook.jsx          ← Order book display
│   ├── OrderForm.jsx          ← Order placement
│   ├── RecentTrades.jsx       ← Trade history
│   └── NewsFeed.jsx           ← Market news
├── context/
│   └── AuthContext.jsx        ← Auth state management
├── App.jsx                    ← Main app component
├── App.css
└── main.jsx

server/routes/
├── authRoutes.js              ← Authentication endpoints
├── realDataRoutes.js          ← Real-time data API
└── ... other routes
```

---

## 🔒 Security Notes

### **⚠️ Current Implementation (Development Only)**

- Passwords stored in plain text (NOT SECURE!)
- Tokens use base64 encoding (NOT SECURE!)
- No HTTPS (use it in production!)

### **✅ Production Improvements Needed**

1. **Hash passwords** with bcrypt:
   ```javascript
   const bcrypt = require('bcrypt');
   const hashedPassword = await bcrypt.hash(password, 10);
   ```

2. **Use proper JWT** tokens:
   ```javascript
   const jwt = require('jsonwebtoken');
   const token = jwt.sign({ userId }, process.env.JWT_SECRET);
   ```

3. **Add HTTPS** - Use SSL certificates

4. **Implement rate limiting** - Prevent brute force attacks

5. **Add input validation** - Sanitize all inputs

6. **CORS configuration** - Restrict to your domain

---

## 🧪 Testing the System

### **Test 1: Create Account**

```bash
curl -X POST http://localhost:5001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "username": "Test User",
    "password": "test123"
  }'
```

### **Test 2: Login**

```bash
curl -X POST http://localhost:5001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "test123"
  }'
```

### **Test 3: Get Portfolio**

```bash
curl http://localhost:5001/api/users/<USER_ID>/portfolio \
  -H "Authorization: Bearer <TOKEN>"
```

### **Test 4: Get AI Signal**

```bash
curl http://localhost:5001/api/real-data/quote/AAPL
```

---

## 🐛 Troubleshooting

| Issue | Solution |
|-------|----------|
| **Login button doesn't work** | Check server is running on port 5001 |
| **Dashboard blank after login** | Check browser console (F12) for errors |
| **AI signals not showing** | Add OpenAI API key to `.env` file |
| **"localhost:5001 refused"** | Server not running - run `npm start` |
| **Can't create account** | Check MongoDB is running |
| **Passwords not matching** | Spaces in input - check form validation |

---

## 📈 Next Steps

1. ✅ **Test login & dashboard** - Create account & explore
2. ⏳ **Add real API keys** - Get Finnhub + OpenAI keys
3. 🤖 **Configure AI analysis** - Enable full AI signals
4. 📊 **Test trading** - Place mock orders
5. 🔐 **Implement security** - Add bcrypt & JWT
6. 🚀 **Deploy to production** - Use proper hosting

---

## 🎓 Learn More

- **Authentication**: See `server/routes/authRoutes.js`
- **Dashboard Logic**: See `client/src/components/Dashboard.jsx`
- **Auth Context**: See `client/src/context/AuthContext.jsx`
- **API Routes**: See `server/routes/realDataRoutes.js`

---

## 🚀 You're All Set!

Your trading platform is ready to use:
- ✅ User authentication
- ✅ Dashboard with AI signals
- ✅ Real market data integration
- ✅ Portfolio management
- ✅ Trading execution

**Time to start trading! 💰**
