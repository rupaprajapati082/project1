import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import RealTimeChart from './RealTimeChart';
import TradingViewChart from './TradingViewChart';
import OrderBook from './OrderBook';
import RecentTrades from './RecentTrades';
import NewsFeed from './NewsFeed';
import './Dashboard.css';

export default function Dashboard({ onLogout, socket }) {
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

    // Listen for ticker updates via socket to update live price
    useEffect(() => {
        if (!socket) return;
        const handleTicker = (data) => {
            if (data && data.symbol === selectedSymbol && typeof data.price === 'number') {
                setCurrentPrice(data.price);
                if (orderType === 'limit') setOrderPrice(data.price.toFixed(2));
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

        socket.on('orderbook', handleOrderBook);
        socket.on('trade', handleTrade);
        socket.on('news', handleNews);

        // Ask server to subscribe to symbol (if supported)
        try { socket.emit && socket.emit('subscribe', selectedSymbol); } catch(e) {}

        return () => {
            socket.off('orderbook', handleOrderBook);
            socket.off('trade', handleTrade);
            socket.off('news', handleNews);
            try { socket.emit && socket.emit('unsubscribe', selectedSymbol); } catch(e) {}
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
                        <span className="balance">Balance: ${(portfolio?.user?.balance ?? 0).toFixed(2)}</span>
                    </div>
                    <button onClick={() => { logout(); onLogout(); }} className="logout-btn">Logout</button>
                </div>
            </header>

            {/* Main Content */}
            <div className="dashboard-content">
                {/* Left Sidebar - Market Overview */}
                <aside className="sidebar">
                    <h3>📊 Market Overview</h3>
                    <div className="market-tickers">
                        {marketData && Object.entries(marketData).map(([symbol, data]) => (
                            <div
                                key={symbol}
                                className={`ticker-item ${selectedSymbol === symbol ? 'active' : ''}`}
                                onClick={() => setSelectedSymbol(symbol)}
                            >
                                <div className="ticker-symbol">{symbol}</div>
                                <div className="ticker-price">{data && typeof data.price === 'number' ? `$${data.price.toFixed(2)}` : '—'}</div>
                                <div className={`ticker-change ${(data && typeof data.trend === 'number' && data.trend >= 0) ? 'up' : 'down'}`}>
                                    {data && typeof data.trend === 'number' ? (data.trend >= 0 ? '📈' : '📉') : ''} {data && typeof data.trend === 'number' ? `${(data.trend * 100).toFixed(2)}%` : ''}
                                </div>
                            </div>
                        ))}
                    </div>

                    <h3 style={{ marginTop: '20px' }}>🎯 Your Positions</h3>
                    <div className="positions-list">
                        {portfolio?.positions?.length > 0 ? (
                            portfolio.positions.map(pos => (
                                <div key={pos._id} className="position-item">
                                    <span className="pos-symbol">{pos.symbol}</span>
                                    <span className="pos-quantity">{pos.quantity} units</span>
                                    <span className={`pos-pnl ${pos.unrealizedPnL >= 0 ? 'profit' : 'loss'}`}>
                                        ${pos.unrealizedPnL?.toFixed(2) || '0.00'}
                                    </span>
                                </div>
                            ))
                        ) : (
                            <p className="no-positions">No open positions</p>
                        )}
                    </div>
                </aside>

                {/* Center - Trading View */}
                <main className="main-content">
                    {/* AI Signal Card */}
                    {aiSignal && aiSignal.marketData && aiSignal.aiSignal && (
                        <div className="ai-signal-card">
                            <h2>{selectedSymbol}</h2>
                            <div className="signal-info">
                                <div className="signal-main">
                                    <div className="current-price">
                                        <span className="label">Current Price</span>
                                        <span className="value">{currentPrice ? `$${currentPrice.toFixed(2)}` : (aiSignal.marketData?.price ? `$${aiSignal.marketData.price.toFixed(2)}` : 'N/A')}</span>
                                    </div>

                                    <div className={`trading-signal signal-${aiSignal.aiSignal?.signal?.toLowerCase() ?? 'hold'}`}>
                                        <span className="signal-text">{aiSignal.aiSignal?.signal ?? 'HOLD'}</span>
                                        <span className="confidence">
                                            {aiSignal.aiSignal?.confidence ?? 0}% Confidence
                                        </span>
                                    </div>

                                    <div className="signal-metrics">
                                        <div className="metric">
                                            <span className="metric-label">Entry Price</span>
                                            <span className="metric-value">${aiSignal.aiSignal?.entry_price?.toFixed(2) ?? 'N/A'}</span>
                                        </div>
                                        <div className="metric">
                                            <span className="metric-label">Stop Loss</span>
                                            <span className="metric-value" style={{ color: '#ff6b6b' }}>
                                                ${aiSignal.aiSignal?.stop_loss?.toFixed(2) ?? 'N/A'}
                                            </span>
                                        </div>
                                        <div className="metric">
                                            <span className="metric-label">Take Profit</span>
                                            <span className="metric-value" style={{ color: '#51cf66' }}>
                                                ${aiSignal.aiSignal?.take_profit?.toFixed(2) ?? 'N/A'}
                                            </span>
                                        </div>
                                        <div className="metric">
                                            <span className="metric-label">Risk:Reward</span>
                                            <span className="metric-value">1:{aiSignal.aiSignal?.risk_reward_ratio?.toFixed(2) ?? 'N/A'}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="signal-reasoning">
                                    <p><strong>Analysis:</strong> {aiSignal.aiSignal?.reasoning ?? 'No analysis available.'}</p>
                                </div>
                            </div>

                                    <div className="signal-actions">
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
                    )}

                    {loading && (
                        <div className="loading">
                            <p>⏳ Loading AI analysis...</p>
                        </div>
                    )}

                    {/* Charts & Order Book */}
                    <div className="charts-section">
                        <div className="chart-container">
                            <RealTimeChart symbol={selectedSymbol} />
                        </div>
                        <div className="chart-container">
                            <TradingViewChart symbol={selectedSymbol} />
                        </div>
                    </div>

                    {/* Order Book & Recent Trades */}
                    <div className="trading-section">
                        <OrderBook bids={bids} asks={asks} />
                        <RecentTrades trades={trades} />
                    </div>
                </main>

                {/* Right Sidebar - News */}
                <aside className="news-sidebar">
                    <h3>📰 Market News</h3>
                    <NewsFeed news={news} />
                </aside>
            </div>
        </div>
    );
}
