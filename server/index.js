require('dotenv').config();
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');

const MatchingEngine = require('./engine/MatchingEngine');
const MarketSimulator = require('./engine/MarketSimulator');
const RiskEngine = require('./engine/RiskEngine');
const RealDataFetcher = require('./engine/RealDataFetcher');
const AIAnalysisService = require('./engine/AIAnalysisService');
const RealtimeDataSocket = require('./engine/RealtimeDataSocket');
const AnalyticsEngine = require('./engine/AnalyticsEngine');

const realDataRoutes = require('./routes/realDataRoutes');
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const contactRoutes = require('./routes/contactRoutes');
const aiSignalsRoutes = require('./routes/aiSignals');

const User = require('./models/User');
const Order = require('./models/Order');
const Trade = require('./models/Trade');
const Position = require('./models/Position');
const { Candle } = require('./models/MarketData');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: { origin: "*", methods: ["GET", "POST"] }
});

app.use(cors());
app.use(express.json());

// MongoDB Connection
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/stock-simulator';
mongoose.connect(MONGO_URI)
    .then(async () => {
        console.log('Connected to MongoDB');
        // Seed default user
        const userId = '65d4b4a1c5d4b4a1c5d4b4a1';
        let user = await User.findById(userId);
        if (!user) {
            await User.create({ 
                _id: userId, 
                username: 'trader1', 
                email: 'trader1@example.com',
                password: 'password123',
                role: 'user',
                balance: 100000 
            });
            console.log('Default user created');
        }

        // Seed admin user (dev)
        const adminEmail = 'admin@realfinance.local';
        let admin = await User.findOne({ email: adminEmail });
        if (!admin) {
            await User.create({
                email: adminEmail,
                username: 'admin',
                password: 'admin123',
                role: 'admin',
                balance: 1000000
            });
            console.log('Admin user created:', adminEmail);
        }

        // Bots will handle initial liquidity via MarketSimulator
    })
    .catch(err => console.error('MongoDB connection error:', err));

// Initialize Engines
MatchingEngine.setEventEmitter(io);
MarketSimulator.start(io);
AnalyticsEngine.start(io);

// Start AI signal manager
const AISignalManager = require('./engine/AISignalManager');
AISignalManager.start(io, parseInt(process.env.AI_SIGNAL_INTERVAL_MS || '60000'));

// Initialize Real-Time Data Socket Handler
const realtimeSocket = new RealtimeDataSocket(io);
realtimeSocket.setupSocketHandlers();

// Register Real Data Routes
app.use('/api/real-data', realDataRoutes);
// Register AI Signals Routes
app.use('/api/ai-signals', aiSignalsRoutes);

// Register Auth Routes
app.use('/api/auth', authRoutes);
// Register Admin Routes
app.use('/api/admin', adminRoutes);
// Contact route
app.use('/api', contactRoutes);

// API Routes
app.get('/api/market/ticker', (req, res) => {
    res.json(MarketSimulator.symbols);
});

// Hybrid endpoint - Real data with fallback to simulator
app.get('/api/market/price/:symbol', async (req, res) => {
    try {
        const { symbol } = req.params;
        
        // Try to fetch real data first
        const isCrypto = ['BTC', 'ETH', 'BNB', 'XRP'].includes(symbol.toUpperCase());
        let realPrice = null;
        
        if (isCrypto) {
            realPrice = await RealDataFetcher.getCryptoPrice(symbol.toUpperCase());
        } else {
            realPrice = await RealDataFetcher.getStockPrice(symbol.toUpperCase());
        }
        
        // Return real data if available, otherwise use simulator
        if (realPrice) {
            res.json({
                symbol: symbol.toUpperCase(),
                data: realPrice,
                source: 'real-time'
            });
        } else {
            const simData = MarketSimulator.symbols[symbol.toUpperCase()];
            if (simData) {
                res.json({
                    symbol: symbol.toUpperCase(),
                    data: simData,
                    source: 'simulator',
                    message: 'Real-time data unavailable, using simulator'
                });
            } else {
                res.status(404).json({ error: 'Symbol not found' });
            }
        }
    } catch (error) {
        console.error('Price fetch error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/market/candles/:symbol', async (req, res) => {
    try {
        const candles = await Candle.find({ symbol: req.params.symbol })
            .sort({ timestamp: -1 })
            .limit(100);
        res.json(candles.reverse());
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/orders', async (req, res) => {
    try {
        const order = await MatchingEngine.addOrder(req.body);
        res.status(201).json(order);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

app.post('/api/orders/:id/cancel', async (req, res) => {
    try {
        const { symbol, side } = req.body;
        const success = await MatchingEngine.cancelOrder(symbol, req.params.id, side);
        if (success) res.json({ message: 'Order cancelled' });
        else res.status(404).json({ error: 'Order not found' });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

app.get('/api/users/:userId/portfolio', async (req, res) => {
    try {
        const [user, positions, orders] = await Promise.all([
            User.findById(req.params.userId),
            Position.find({ userId: req.params.userId }),
            Order.find({ userId: req.params.userId, status: { $in: ['pending', 'partially_filled'] } })
        ]);

        // Calculate current equity and margin info
        const prices = {};
        for (const s in MarketSimulator.symbols) prices[s] = MarketSimulator.symbols[s].price;

        const risk = await RiskEngine.checkRisk(req.params.userId, prices);

        res.json({ user, positions, openOrders: orders, risk });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// WebSocket logic
io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    socket.on('join_user', (userId) => {
        socket.join(userId.toString());
        console.log(`User ${userId} joined their private channel`);
    });

    socket.on('subscribe', (symbol) => {
        socket.join(symbol);
        // Instant broadcast of current book to new subscriber
        MatchingEngine.broadcastOrderBook(symbol);
    });

    socket.on('disconnect', () => {
        console.log('Client disconnected');
    });
});

// Periodic Risk Check
setInterval(() => {
    const prices = {};
    for (const s in MarketSimulator.symbols) prices[s] = MarketSimulator.symbols[s].price;
    RiskEngine.processLiquidations(prices, io);
}, 5000);

const PORT = process.env.PORT || 5001;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
