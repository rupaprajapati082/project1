import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import RealTimeChart from './RealTimeChart';
import TradingViewChart from './TradingViewChart';
import OrderBook from './OrderBook';
import RecentTrades from './RecentTrades';
import NewsFeed from './NewsFeed';
import LiveMarket from './LiveMarket';
import './Dashboard.css';

export default function Dashboard({ onLogout, socket, selectedFeature }) {
    const { user, logout } = useAuth();
    const [portfolio, setPortfolio] = useState(null);
    const [marketData, setMarketData] = useState(null);
    const [selectedSymbol, setSelectedSymbol] = useState('AAPL');
    const [aiSignal, setAiSignal] = useState(null);
    const [loading, setLoading] = useState(true);
    const [chartData, setChartData] = useState([]);
    const [bids, setBids] = useState([]);
    const [asks, setAsks] = useState([]);
    const [trades, setTrades] = useState([]);
    const [currentPrice, setCurrentPrice] = useState(null);
    const [orderType, setOrderType] = useState('market');
    const [orderPrice, setOrderPrice] = useState('');
    const [orderQuantity, setOrderQuantity] = useState(1);
    const [news, setNews] = useState([]);
    const [activeTab, setActiveTab] = useState(selectedFeature || 'trading');
    const [fullChart, setFullChart] = useState(false);
    const [wideChart, setWideChart] = useState(false);
    const [gridChart, setGridChart] = useState(false);
    const [gridSymbols, setGridSymbols] = useState(['AAPL', 'TSLA', 'BTC', 'SPX']);
    const [gridFocus, setGridFocus] = useState(0);

    // Derived signal helpers
    const deriveSignalDetails = (aiSignalObj) => {
        const signal = aiSignalObj?.aiSignal || null;
        const current = currentPrice ?? aiSignalObj?.marketData?.price ?? null;
        const generatedAt = signal?.generated_at || signal?.timestamp || aiSignalObj?.generatedAt || null;
        const signalId = signal?.id || aiSignalObj?.id || (signal ? `${selectedSymbol}-${Math.floor(Math.random()*100000)}` : '—');
        const timeframe = signal?.timeframe || signal?.tf || '1h';

        // Determine status
        let status = 'Active';
        try {
            const type = (signal?.signal || '').toUpperCase();
            const tp = Number(signal?.take_profit || signal?.target || 0);
            const sl = Number(signal?.stop_loss || 0);
            if (type === 'BUY' && tp && current >= tp) status = 'Target Hit';
            else if (type === 'SELL' && tp && current <= tp) status = 'Target Hit';
            else if (sl && ((type === 'BUY' && current <= sl) || (type === 'SELL' && current >= sl))) status = 'Stop Loss Hit';
            // expire after 24h
            if (generatedAt) {
                const age = Date.now() - new Date(generatedAt).getTime();
                if (age > 24 * 60 * 60 * 1000) status = 'Expired';
            }
        } catch (e) { }

        // Derive reasons (best-effort)
        const reasons = [];
        const reasoningText = (signal?.reasoning || aiSignalObj?.analysis || '').toLowerCase();
        if (Array.isArray(signal?.reasons) && signal.reasons.length) {
            signal.reasons.forEach(r => reasons.push(r));
        } else {
            if (reasoningText.includes('rsi') || reasoningText.includes('oversold') || reasoningText.includes('overbought')) reasons.push('RSI indicates oversold/overbought');
            if (reasoningText.includes('volume')) reasons.push('Volume spike detected');
            if (reasoningText.includes('trend') || reasoningText.includes('reversal')) reasons.push('Trend reversal confirmed');
            if (reasoningText.includes('news') || reasoningText.includes('sentiment') || reasoningText.includes('positive')) reasons.push('News sentiment positive');
        }

        // Performance (fallbacks)
        const perf = aiSignalObj?.performance || aiSignalObj?.stats || {};

        return { signal, generatedAt, signalId, timeframe, status, reasons, perf };
    };

    // Fetch user portfolio
    useEffect(() => {
        const fetchPortfolio = async () => {
            try {
                const response = await fetch(`http://localhost:5001/api/users/${user._id}/portfolio`, {
                    headers: {
                        'Authorization': `Bearer ${localStorage.getItem('token')}`
                    }
                });
                const data = await response.json();
                setPortfolio(data);
            } catch (err) {
                console.error('Error fetching portfolio:', err);
            }
        };

        if (user) fetchPortfolio();
    }, [user]);

    // Fetch market data
    useEffect(() => {
        const fetchMarketData = async () => {
            try {
                const response = await fetch('http://localhost:5001/api/market/ticker');
                const data = await response.json();
                setMarketData(data);
            } catch (err) {
                console.error('Error fetching market data:', err);
            }
        };

        fetchMarketData();
        const interval = setInterval(fetchMarketData, 5000);
        return () => clearInterval(interval);
    }, []);

    // update current price when marketData or aiSignal changes
    useEffect(() => {
        const priceFromMarket = marketData && marketData[selectedSymbol] && typeof marketData[selectedSymbol].price === 'number'
            ? marketData[selectedSymbol].price
            : null;
        const priceFromAi = aiSignal && aiSignal.marketData && typeof aiSignal.marketData.price === 'number'
            ? aiSignal.marketData.price
            : null;

        setCurrentPrice(priceFromMarket ?? priceFromAi ?? null);
        if (orderType === 'limit' && (priceFromMarket || priceFromAi)) {
            setOrderPrice((priceFromMarket ?? priceFromAi).toFixed(2));
        }
    }, [marketData, aiSignal, selectedSymbol, orderType]);

    // Listen for ticker updates via socket to update live price and marketData
    useEffect(() => {
        if (!socket) return;
        const handleTicker = (data) => {
            if (data && typeof data.price === 'number') {
                // Update marketData for this symbol
                setMarketData(prev => ({
                    ...prev,
                    [data.symbol]: { ...prev?.[data.symbol], price: data.price }
                }));

                // Update current price if it's the selected symbol
                if (data.symbol === selectedSymbol) {
                    setCurrentPrice(data.price);
                    if (orderType === 'limit') setOrderPrice(data.price.toFixed(2));
                }
            }
        };
        socket.on('ticker', handleTicker);
        return () => { socket.off('ticker', handleTicker); };
    }, [socket, selectedSymbol, orderType]);

    // Fetch AI signal for selected symbol
    useEffect(() => {
        const fetchAiSignal = async () => {
            try {
                setLoading(true);
                const response = await fetch(
                    `http://localhost:5001/api/real-data/quote/${selectedSymbol}`
                );
                const data = await response.json();
                setAiSignal(data);
            } catch (err) {
                console.error('Error fetching AI signal:', err);
            } finally {
                setLoading(false);
            }
        };

        fetchAiSignal();
    }, [selectedSymbol]);

    // Update activeTab when selectedFeature changes
    useEffect(() => {
        if (selectedFeature) {
            // Map feature IDs to tab names
            const featureMap = {
                'ai-signals': 'signals',
                'charts': 'trading',
                'portfolio': 'portfolio',
                'news': 'news',
                'websocket': 'trading',
                'security': 'trading'
            };
            setActiveTab(featureMap[selectedFeature] || 'trading');
        }
    }, [selectedFeature]);

    const handlePlaceOrder = async (side) => {
        if (!user) return alert('Please login');

        const quantity = Number(orderQuantity);
        if (!quantity || quantity <= 0) return alert('Invalid quantity');

        const type = orderType === 'limit' ? 'limit' : 'market';
        const price = type === 'limit' ? Number(orderPrice) : null;
        if (type === 'limit' && (!price || price <= 0)) return alert('Invalid limit price');

        const payload = {
            userId: user._id,
            symbol: selectedSymbol,
            side: side,
            quantity,
            type,
            price
        };

        try {
            const res = await fetch('http://localhost:5001/api/orders', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify(payload)
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Order failed');
            alert(`Order placed: ${data._id || 'ok'}`);
            // refresh portfolio
            const pRes = await fetch(`http://localhost:5001/api/users/${user._id}/portfolio`, {
                headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
            });
            const pData = await pRes.json();
            setPortfolio(pData);

            // Build a user-order AI signal preview and switch to Signals tab
            try {
                const mkt = marketData?.[selectedSymbol] || {};
                const execPrice = type === 'limit' ? price : (currentPrice ?? mkt.price ?? 0);
                const vol = typeof mkt.volatility === 'number' ? mkt.volatility : 0.01;
                const rr = 2; // risk-reward ratio 1:2
                const riskDist = execPrice * Math.max(vol, 0.005) * 2;
                const rewardDist = riskDist * rr;
                const isBuy = side.toLowerCase() === 'buy';
                const tp = isBuy ? (execPrice + rewardDist) : (execPrice - rewardDist);
                const sl = isBuy ? (execPrice - riskDist) : (execPrice + riskDist);

                const localSignal = {
                    marketData: {
                        price: execPrice,
                        volatility: mkt.volatility,
                        trend: mkt.trend,
                        trendText: (mkt.trend ?? 0) >= 0 ? 'Bullish' : 'Bearish'
                    },
                    aiSignal: {
                        id: `${selectedSymbol}-${Date.now()}`,
                        signal: side.toUpperCase(),
                        entry_price: execPrice,
                        take_profit: tp,
                        stop_loss: sl,
                        timeframe: '1h',
                        confidence: 100,
                        reasons: [
                            'User order placed',
                            'Targets and stops derived from current volatility'
                        ],
                        risk_reward_ratio: rr
                    },
                    generatedAt: new Date().toISOString()
                };
                setAiSignal(localSignal);
                setActiveTab('signals');
            } catch (_) {}
        } catch (err) {
            console.error('Order error', err);
            alert('Order failed: ' + err.message);
        }
    };

    // Subscribe to socket orderbook/trade updates for selected symbol
    useEffect(() => {
        if (!socket) return;

        const handleOrderBook = (data) => {
            try {
                if (data && data.symbol === selectedSymbol) {
                    setBids(Array.isArray(data.bids) ? data.bids : []);
                    setAsks(Array.isArray(data.asks) ? data.asks : []);
                }
            } catch (e) {
                console.error('OrderBook handler error', e);
            }
        };

        const handleTrade = (trade) => {
            try {
                if (trade && trade.symbol === selectedSymbol) {
                    setTrades(prev => [trade, ...prev].slice(0, 100));
                }
            } catch (e) {
                console.error('Trade handler error', e);
            }
        };

        const handleNews = (n) => {
            try {
                if (!n) return;
                setNews(prev => [n, ...prev].slice(0, 50));
            } catch (e) { console.error('News handler error', e); }
        };

        const handlePortfolioUpdate = (data) => {
            console.log('Portfolio update:', data);
            setPortfolio(prev => ({
                ...prev,
                user: data.user,
                positions: data.positions
            }));
        };

        const handleRiskUpdate = (riskData) => {
            console.log('Risk update:', riskData);
            setPortfolio(prev => ({
                ...prev,
                risk: riskData
            }));
        };

        socket.on('orderbook', handleOrderBook);
        socket.on('trade', handleTrade);
        socket.on('news', handleNews);
        socket.on('portfolioUpdate', handlePortfolioUpdate);
        socket.on('riskUpdate', handleRiskUpdate);

        // Real-time server subscription & update handling
        const handleRealDataUpdate = (payload) => {
            try {
                if (!payload || payload.symbol !== selectedSymbol) return;
                // payload: { symbol, marketData, technicalData, aiSignal, timestamp, source }
                if (payload.marketData) {
                    setMarketData(prev => ({ ...(prev || {}), [payload.symbol]: payload.marketData }));
                }
                if (payload.aiSignal) {
                    setAiSignal({ marketData: payload.marketData, aiSignal: payload.aiSignal, generatedAt: payload.timestamp });
                }
                if (payload.technicalData) {
                    // Could be used in UI later
                }
                // If orderbook/trades included
                if (payload.orderbook) {
                    setBids(Array.isArray(payload.orderbook.bids) ? payload.orderbook.bids : []);
                    setAsks(Array.isArray(payload.orderbook.asks) ? payload.orderbook.asks : []);
                }
                if (payload.trades) {
                    setTrades(prev => [...(Array.isArray(payload.trades) ? payload.trades : []), ...prev].slice(0, 200));
                }
                // update current price
                if (payload.marketData && typeof payload.marketData.price === 'number') {
                    setCurrentPrice(payload.marketData.price);
                    if (orderType === 'limit') setOrderPrice(payload.marketData.price.toFixed(2));
                }
            } catch (e) { console.error('real-data-update handler error', e); }
        };

        socket.on('real-data-update', handleRealDataUpdate);

        // Ask server to subscribe to real-data feed for this symbol
        try { socket.emit && socket.emit('subscribe-real-data', selectedSymbol); } catch(e) {}

        return () => {
            socket.off('orderbook', handleOrderBook);
            socket.off('trade', handleTrade);
            socket.off('news', handleNews);
            socket.off('portfolioUpdate', handlePortfolioUpdate);
            socket.off('riskUpdate', handleRiskUpdate);
            socket.off('real-data-update', handleRealDataUpdate);
            try { socket.emit && socket.emit('unsubscribe-real-data', selectedSymbol); } catch(e) {}
        };
    }, [socket, selectedSymbol]);

    if (!user) return null;

    return (
        <div className="dashboard">
            {/* Header */}
            <header className="dashboard-header">
                <div className="header-left">
                    <h1>💰 Real Finance Trading Platform</h1>
                </div>
                <div className="header-right">
                    <div className="user-info">
                        <span>👤 {user.username || user.email}</span>
                        <span className="balance">
                            Bal: ${(portfolio?.risk?.balance ?? 0).toFixed(2)} | 
                            Eq: ${(portfolio?.risk?.equity ?? 0).toFixed(2)}
                        </span>
                    </div>
                    <button onClick={() => { logout(); onLogout(); }} className="logout-btn">Logout</button>
                </div>
            </header>

            {/* Feature Navigation Tabs */}
            <div className="dashboard-tabs">
                <button 
                    className={`tab-btn ${activeTab === 'trading' ? 'active' : ''}`}
                    onClick={() => setActiveTab('trading')}
                >
                    📊 Charts & Trading
                </button>
                <button 
                    className={`tab-btn ${activeTab === 'signals' ? 'active' : ''}`}
                    onClick={() => setActiveTab('signals')}
                >
                    🤖 AI Signals
                </button>
                <button 
                    className={`tab-btn ${activeTab === 'portfolio' ? 'active' : ''}`}
                    onClick={() => setActiveTab('portfolio')}
                >
                    💼 Portfolio
                </button>
                <button 
                    className={`tab-btn ${activeTab === 'news' ? 'active' : ''}`}
                    onClick={() => setActiveTab('news')}
                >
                    📰 News & Analysis
                </button>
            </div>

            {/* Main Content */}
            <div className="dashboard-content">
                {/* Left Sidebar - Market Overview */}
                <aside className="sidebar">
                    <LiveMarket />
                    <h3>📊 Market Overview</h3>
                    <div className="market-tickers">
                        {marketData && Object.entries(marketData).map(([symbol, data]) => (
                            <div
                                key={symbol}
                                className={`ticker-item ${selectedSymbol === symbol ? 'active' : ''}`}
                                onClick={() => setSelectedSymbol(symbol)}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                                    <div className="ticker-symbol">{symbol}</div>
                                    <div style={{ fontSize: '10px', color: '#777' }}>Vol: {(data?.volatility * 100).toFixed(2)}%</div>
                                </div>
                                <div className="ticker-price">{data && typeof data.price === 'number' ? `$${data.price.toFixed(2)}` : '—'}</div>
                                <div className={`ticker-change ${(data && typeof data.trend === 'number' && data.trend >= 0) ? 'up' : 'down'}`}>
                                    {data && typeof data.trend === 'number' ? (data.trend >= 0 ? '▲' : '▼') : ''} {data && typeof data.trend === 'number' ? `${Math.abs(data.trend * 100).toFixed(2)}%` : ''}
                                </div>
                            </div>
                        ))}
                    </div>

                    <h3 style={{ marginTop: '20px' }}>🎯 Your Positions</h3>
                    <div className="positions-list">
                        {portfolio?.positions?.length > 0 ? (
                            portfolio.positions.map(pos => {
                                const currentPrice = marketData?.[pos.symbol]?.price || pos.averagePrice;
                                const pnl = (currentPrice - pos.averagePrice) * pos.quantity;
                                return (
                                <div key={pos._id} className="position-item">
                                    <span className="pos-symbol">{pos.symbol}</span>
                                    <span className="pos-quantity">{pos.quantity} units</span>
                                    <span className={`pos-pnl ${pnl >= 0 ? 'profit' : 'loss'}`}>
                                        ${pnl.toFixed(2)}
                                    </span>
                                </div>
                                );
                            })
                        ) : (
                            <p className="no-positions">No open positions</p>
                        )}
                    </div>
                </aside>

                {/* Center - Trading View */}
                <main className="main-content">
                    {/* Trading & Charts Tab */}
                    {activeTab === 'trading' && (
                        <>
                            {/* Charts & Order Book */}
                            <div className="charts-section">
                                <div className="chart-container" style={{ position: 'relative' }}>
                                    <div style={{ position: 'absolute', right: 10, top: 10, zIndex: 5, display: 'flex', gap: 8 }}>
                                        <button className="btn btn-sm btn-secondary" onClick={() => setWideChart(true)}>▭ Wide</button>
                                        <button className="btn btn-sm btn-secondary" onClick={() => setGridChart(true)}>🗔 Grid</button>
                                        <button className="btn btn-sm btn-dark" onClick={() => setFullChart(true)}>⤢ Full Screen</button>
                                    </div>
                                    <TradingViewChart data={chartData} symbol={selectedSymbol} currentPrice={currentPrice} />
                                </div>
                            </div>

                            {/* Order Form Section */}
                            <div className="order-section" style={{ padding: '20px', background: '#1e222d', margin: '20px 0', borderRadius: '8px' }}>
                                <h3>Trade {selectedSymbol}</h3>
                                <div className="order-form-inline" style={{ display: 'flex', gap: '15px', alignItems: 'center', flexWrap: 'wrap' }}>
                                    <div className="form-group">
                                        <label>Type</label>
                                        <select value={orderType} onChange={e => setOrderType(e.target.value)} className="form-select">
                                            <option value="market">Market</option>
                                            <option value="limit">Limit</option>
                                        </select>
                                    </div>
                                    
                                    {orderType === 'limit' && (
                                        <div className="form-group">
                                            <label>Price</label>
                                            <input 
                                                type="number" 
                                                step="0.01" 
                                                min="0" 
                                                className="form-control" 
                                                value={orderPrice} 
                                                onChange={e => setOrderPrice(e.target.value)} 
                                                placeholder={currentPrice ? currentPrice.toFixed(2) : ''} 
                                            />
                                        </div>
                                    )}

                                    <div className="form-group">
                                        <label>Quantity</label>
                                        <input 
                                            type="number" 
                                            min="1" 
                                            step="1" 
                                            className="form-control" 
                                            value={orderQuantity} 
                                            onChange={e => setOrderQuantity(e.target.value)} 
                                        />
                                    </div>

                                    <div className="order-actions" style={{ display: 'flex', gap: '10px', marginTop: '24px' }}>
                                        <button className="btn btn-success" onClick={() => handlePlaceOrder('buy')} style={{ minWidth: '100px' }}>
                                            BUY
                                        </button>
                                        <button className="btn btn-danger" onClick={() => handlePlaceOrder('sell')} style={{ minWidth: '100px' }}>
                                            SELL
                                        </button>
                                    </div>
                                </div>
                                
                                {/* Live PnL Display for this symbol */}
                                {portfolio?.positions?.find(p => p.symbol === selectedSymbol) && (
                                    <div className="position-summary" style={{ marginTop: '15px', padding: '10px', background: '#2b3139', borderRadius: '4px' }}>
                                        <span style={{ marginRight: '20px' }}>
                                            Position: <strong>{portfolio.positions.find(p => p.symbol === selectedSymbol).quantity}</strong>
                                        </span>
                                        <span>
                                            Unrealized PnL: 
                                            <strong className={((marketData?.[selectedSymbol]?.price || portfolio.positions.find(p => p.symbol === selectedSymbol).averagePrice) - portfolio.positions.find(p => p.symbol === selectedSymbol).averagePrice) * portfolio.positions.find(p => p.symbol === selectedSymbol).quantity >= 0 ? 'profit-text' : 'loss-text'} style={{ marginLeft: '5px', color: ((marketData?.[selectedSymbol]?.price || portfolio.positions.find(p => p.symbol === selectedSymbol).averagePrice) - portfolio.positions.find(p => p.symbol === selectedSymbol).averagePrice) * portfolio.positions.find(p => p.symbol === selectedSymbol).quantity >= 0 ? '#764ba2' : '#e02424' }}>
                                                ${(((marketData?.[selectedSymbol]?.price || portfolio.positions.find(p => p.symbol === selectedSymbol).averagePrice) - portfolio.positions.find(p => p.symbol === selectedSymbol).averagePrice) * portfolio.positions.find(p => p.symbol === selectedSymbol).quantity).toFixed(2)}
                                            </strong>
                                        </span>
                                    </div>
                                )}
                            </div>

                            {/* Order Book & Recent Trades */}
                            <div className="trading-section">
                                <OrderBook bids={bids} asks={asks} />
                                <RecentTrades trades={trades} />
                            </div>
                        </>
                    )}

                    {/* AI Signals Tab */}
                    {activeTab === 'signals' && (
                        <>
                            {aiSignal && aiSignal.marketData && aiSignal.aiSignal && (() => {
                                const details = deriveSignalDetails(aiSignal);
                                const s = details.signal || {};
                                return (
                                <div className="ai-signal-card">
                                    <div className="signal-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                                        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                                            <h2 style={{ margin: 0 }}>{selectedSymbol}</h2>
                                            <div className={`trading-signal signal-${(s.signal || 'hold').toLowerCase()}`} style={{ padding: '8px 12px', fontSize: '14px' }}>
                                                <strong style={{ marginRight: 8 }}>{(s.signal || 'HOLD').toUpperCase()}</strong>
                                                <span className="confidence">{s.confidence ?? 0}%</span>
                                            </div>
                                            <div style={{ marginLeft: 8, color: '#666', fontSize: 13 }}>{details.timeframe}</div>
                                        </div>

                                        <div className="performance-summary" style={{ textAlign: 'right', fontSize: 13 }}>
                                            <div style={{ fontSize: 12, color: '#888' }}>Win Rate</div>
                                            <div style={{ fontWeight: 700 }}>{(details.perf?.winRate24h ?? details.perf?.win_rate_24h) || 'N/A'} / {(details.perf?.winRate7d ?? details.perf?.win_rate_7d) || 'N/A'}</div>
                                            <div style={{ fontSize: 12, color: '#888', marginTop: 6 }}>Avg R:R</div>
                                            <div style={{ fontWeight: 700 }}>{details.perf?.avgRiskReward ?? details.perf?.avg_rr ?? 'N/A'}</div>
                                            <div style={{ fontSize: 12, color: '#888', marginTop: 6 }}>Signals Today</div>
                                            <div style={{ fontWeight: 700 }}>{details.perf?.signalsToday ?? details.perf?.today_count ?? 'N/A'}</div>
                                        </div>
                                    </div>

                                    <div className="signal-info">
                                        <div className="signal-main">
                                            <div className="current-price">
                                                <span className="label">Current Price</span>
                                                <span className="value">{currentPrice ? `$${currentPrice.toFixed(2)}` : (aiSignal.marketData?.price ? `$${aiSignal.marketData.price.toFixed(2)}` : 'N/A')}</span>
                                            </div>

                                            <div style={{ display: 'flex', gap: 12, marginTop: 12 }}>
                                                <div className="metric" style={{ flex: 1 }}>
                                                    <span className="metric-label">Entry</span>
                                                    <span className="metric-value">${(s.entry_price ?? s.entry ?? s.entryPrice)?.toFixed ? (Number(s.entry_price ?? s.entry ?? s.entryPrice)).toFixed(2) : 'N/A'}</span>
                                                </div>
                                                <div className="metric" style={{ flex: 1 }}>
                                                    <span className="metric-label">Target</span>
                                                    <span className="metric-value" style={{ color: '#764ba2' }}>${(s.take_profit ?? s.target)?.toFixed ? (Number(s.take_profit ?? s.target)).toFixed(2) : 'N/A'}</span>
                                                </div>
                                                <div className="metric" style={{ flex: 1 }}>
                                                    <span className="metric-label">Stop Loss</span>
                                                    <span className="metric-value" style={{ color: '#ff6b6b' }}>${(s.stop_loss ?? s.sl)?.toFixed ? (Number(s.stop_loss ?? s.sl)).toFixed(2) : 'N/A'}</span>
                                                </div>
                                            </div>

                                            <div style={{ marginTop: 12 }}>
                                                <span className="metric-label">Risk:Reward</span>
                                                <span className="metric-value" style={{ marginLeft: 10 }}>1:{s.risk_reward_ratio ?? s.riskReward ?? 'N/A'}</span>
                                            </div>
                                        </div>

                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                            <div className="signal-reasoning" style={{ padding: 12 }}>
                                                <strong>Signal Reason</strong>
                                                <ul style={{ marginTop: 8, paddingLeft: 18 }}>
                                                    {details.reasons && details.reasons.length > 0 ? (
                                                        details.reasons.map((r, i) => <li key={i}>{r}</li>)
                                                    ) : (
                                                        <li>{s.reasoning ?? 'No detailed reasons available.'}</li>
                                                    )}
                                                </ul>
                                            </div>

                                            <div className="market-context" style={{ padding: 12, background: '#f8f9fa', borderRadius: 8 }}>
                                                <strong>Market Context</strong>
                                                <div style={{ marginTop: 8, display: 'flex', gap: 12 }}>
                                                    <div style={{ fontSize: 13 }}><span style={{ color: '#888' }}>Trend:</span> {(aiSignal.marketData?.trendText) || (aiSignal.marketData?.trend >= 0 ? 'Bullish' : 'Bearish')}</div>
                                                    <div style={{ fontSize: 13 }}><span style={{ color: '#888' }}>Volatility:</span> {(aiSignal.marketData?.volatilityText) || (aiSignal.marketData?.volatility ? (aiSignal.marketData.volatility > 0.02 ? 'High' : aiSignal.marketData.volatility > 0.005 ? 'Medium' : 'Low') : 'N/A')}</div>
                                                </div>
                                            </div>

                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                    <div className={`signal-status`} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                        <span style={{ width: 10, height: 10, borderRadius: 6, display: 'inline-block', background: details.status === 'Active' ? '#00c076' : details.status === 'Target Hit' ? '#2b8a3e' : details.status === 'Stop Loss Hit' ? '#ff6b6b' : '#aaa' }}></span>
                                                        <strong>{details.status}</strong>
                                                    </div>
                                                    <div style={{ color: '#888', marginLeft: 12, fontSize: 13 }}>
                                                        Generated: {details.generatedAt ? new Date(details.generatedAt).toLocaleString() : '—'}
                                                    </div>
                                                </div>

                                                <div style={{ fontSize: 12, color: '#888' }}>
                                                    Signal ID: {details.signalId}
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* quick actions */}
                                    <div className="signal-actions" style={{ marginTop: 14 }}>
                                        <div className="order-form-inline" style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                                            <select value={orderType} onChange={e => setOrderType(e.target.value)} className="form-select form-select-sm" style={{ width: 120 }}>
                                                <option value="market">Market</option>
                                                <option value="limit">Limit</option>
                                            </select>
                                            <input type="number" step="any" min="0" className="form-control form-control-sm" style={{ width: 120 }} value={orderPrice} onChange={e => setOrderPrice(e.target.value)} placeholder={currentPrice ? currentPrice.toFixed(2) : ''} />
                                            <input type="number" min="0" step="any" className="form-control form-control-sm" style={{ width: 120 }} value={orderQuantity} onChange={e => setOrderQuantity(e.target.value)} />
                                            <button className="btn btn-success btn-sm" onClick={() => handlePlaceOrder('buy')}>💳 Buy</button>
                                            <button className="btn btn-danger btn-sm" onClick={() => handlePlaceOrder('sell')}>📉 Sell</button>
                                        </div>
                                    </div>
                                </div>
                                );
                            })()}

                            {/* Manual Insights for Specific Symbols */}
                            {(() => {
                                const notes = {
                                    'OIL': [
                                        '📈 OIL',
                                        'Price moved up against your short position',
                                        'Trending upward short-term',
                                        'Signal:  Avoid adding new short',
                                        'Consider:  Wait for pullback or reversal signal'
                                    ],
                                    'NGAS': [
                                        '↔️ NGAS',
                                        'Price hasn’t moved much',
                                        'Low volatility',
                                        'Signal:  Hold / Watch',
                                        'No clear direction yet'
                                    ]
                                };
                                const msgs = notes[selectedSymbol];
                                if (!msgs) return null;
                                return (
                                    <div style={{ marginTop: 16, background: '#f8f9fa', borderRadius: 8, border: '1px solid #e6e6e6' }}>
                                        <div style={{ padding: 14 }}>
                                            <div style={{ fontWeight: 700, marginBottom: 6 }}>{msgs[0]}</div>
                                            <ul style={{ margin: 0, paddingLeft: 18, color: '#333' }}>
                                                {msgs.slice(1).map((m, i) => (<li key={i}>{m}</li>))}
                                            </ul>
                                        </div>
                                    </div>
                                );
                            })()}

                            {loading && (
                                <div className="loading">
                                    <p>⏳ Loading AI analysis...</p>
                                </div>
                            )}
                        </>
                    )}

                    {/* Portfolio Tab */}
                    {activeTab === 'portfolio' && (
                        <div className="portfolio-view">
                            <h2>💼 Portfolio Overview</h2>
                            <div className="portfolio-summary">
                                <div className="summary-card">
                                    <span className="label">Total Balance</span>
                                    <span className="value">${(portfolio?.risk?.balance ?? portfolio?.user?.balance ?? 0).toFixed(2)}</span>
                                </div>
                                <div className="summary-card">
                                    <span className="label">Equity</span>
                                    <span className="value">${(portfolio?.risk?.equity ?? portfolio?.user?.balance ?? 0).toFixed(2)}</span>
                                </div>
                                <div className="summary-card">
                                    <span className="label">Unrealized PnL</span>
                                        <span className={`value ${portfolio?.risk?.unrealizedPnL >= 0 ? 'profit-text' : 'loss-text'}`} style={{ color: portfolio?.risk?.unrealizedPnL >= 0 ? '#764ba2' : '#e02424' }}>
                                        ${(portfolio?.risk?.unrealizedPnL ?? 0).toFixed(2)}
                                    </span>
                                </div>
                                <div className="summary-card">
                                    <span className="label">Margin Ratio</span>
                                    <span className="value">{(portfolio?.risk?.marginRatio ?? 0).toFixed(2)}</span>
                                </div>
                            </div>

                            <h3>Open Positions</h3>
                            <div className="positions-table">
                                {portfolio?.positions?.length > 0 ? (
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>Symbol</th>
                                                <th>Quantity</th>
                                                <th>Entry Price</th>
                                                <th>Current Price</th>
                                                <th>P&L</th>
                                                <th>Return %</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {portfolio.positions.map(pos => {
                                                const currentPrice = marketData?.[pos.symbol]?.price || pos.averagePrice;
                                                const pnl = (currentPrice - pos.averagePrice) * pos.quantity;
                                                const investedValue = Math.abs(pos.quantity) * pos.averagePrice;
                                                const returnPercent = investedValue !== 0 ? (pnl / investedValue) * 100 : 0;
                                                
                                                return (
                                                <tr key={pos._id}>
                                                    <td className="symbol">{pos.symbol}</td>
                                                    <td style={{ color: pos.quantity >= 0 ? '#00c076' : '#e02424' }}>
                                                        {pos.quantity > 0 ? `Long ${pos.quantity}` : `Short ${Math.abs(pos.quantity)}`}
                                                    </td>
                                                    <td>${pos.averagePrice?.toFixed(2) || '0.00'}</td>
                                                    <td>${currentPrice?.toFixed(2) || '0.00'}</td>
                                                    <td className={pnl >= 0 ? 'profit' : 'loss'}>
                                                        ${pnl.toFixed(2)}
                                                    </td>
                                                    <td className={returnPercent >= 0 ? 'profit' : 'loss'}>
                                                        {returnPercent.toFixed(2)}%
                                                    </td>
                                                </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                ) : (
                                    <p className="no-positions">No open positions</p>
                                )}
                            </div>
                        </div>
                    )}

                    {/* News Tab */}
                    {activeTab === 'news' && (
                        <div className="news-view">
                            <h2>📰 Market News & Analysis</h2>
                            <div className="news-container">
                                <NewsFeed news={news} />
                            </div>
                        </div>
                    )}
                </main>

                {/* Fullscreen Chart Overlay */}
                {fullChart && (
                    <div className="chart-fullscreen">
                        <div className="fullchart-topbar">
                            <div className="fc-left">
                                <span className="fc-symbol">{selectedSymbol}</span>
                                <span className="fc-price">{currentPrice ? `$${currentPrice.toFixed(2)}` : '—'}</span>
                            </div>
                            <div className="fc-actions">
                                <button className="btn btn-light btn-sm" onClick={() => setFullChart(false)}>✕ Close</button>
                            </div>
                        </div>
                        <div className="fullchart-wrap">
                            <TradingViewChart data={chartData} symbol={selectedSymbol} currentPrice={currentPrice} />
                        </div>
                    </div>
                )}

                {wideChart && (
                    <div className="chart-wide">
                        <div className="widechart-topbar">
                            <div className="fc-left">
                                <span className="fc-symbol">{selectedSymbol}</span>
                                <span className="fc-price">{currentPrice ? `$${currentPrice.toFixed(2)}` : '—'}</span>
                            </div>
                            <div className="fc-actions">
                                <button className="btn btn-light btn-sm" onClick={() => setWideChart(false)}>✕ Close</button>
                            </div>
                        </div>
                        <div className="widechart-wrap">
                            <TradingViewChart data={chartData} symbol={selectedSymbol} currentPrice={currentPrice} />
                        </div>
                    </div>
                )}

                {gridChart && (
                    <div className="chart-grid">
                        <div className="grid-topbar">
                            <div className="fc-left">
                                <span style={{ fontWeight: 800 }}>Multi‑Chart Board</span>
                            </div>
                            <div className="fc-actions">
                                <button className="btn btn-light btn-sm" onClick={() => setGridChart(false)}>✕ Close</button>
                            </div>
                        </div>
                        <div className="grid-body">
                            <div className="grid-charts">
                                {gridSymbols.map((sym, idx) => {
                                    const price = marketData?.[sym]?.price;
                                    return (
                                        <div key={idx} className={`grid-tile ${gridFocus === idx ? 'active' : ''}`} onClick={() => setGridFocus(idx)}>
                                            <div className="tile-head">
                                                <span className="tile-sym">{sym}</span>
                                                <span className="tile-price">{typeof price === 'number' ? `$${price.toFixed(2)}` : '—'}</span>
                                            </div>
                                            <div className="tile-chart">
                                                <TradingViewChart symbol={sym} currentPrice={price} />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                            <div className="grid-watchlist">
                                <div className="watchlist-head">Watchlist</div>
                                <div className="watchlist-items">
                                    {marketData && Object.entries(marketData).slice(0, 20).map(([sym, d]) => (
                                        <button
                                            key={sym}
                                            className="watchlist-item"
                                            onClick={() => {
                                                setGridSymbols(prev => prev.map((s, i) => i === gridFocus ? sym : s));
                                            }}
                                        >
                                            <span className="w-sym">{sym}</span>
                                            <span className={`w-chg ${d?.trend >= 0 ? 'up' : 'down'}`}>{typeof d?.trend === 'number' ? `${(d.trend*100).toFixed(2)}%` : ''}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Right Sidebar - News (hidden when on news tab) */}
                {activeTab !== 'news' && (
                    <aside className="news-sidebar">
                        <h3>📰 Market News</h3>
                        <NewsFeed news={news} />
                    </aside>
                )}
            </div>
        </div>
    );
}
