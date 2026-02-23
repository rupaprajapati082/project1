import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import RealTimeChart from './RealTimeChart';
import TradingViewChart from './TradingViewChart';
import OrderBook from './OrderBook';
import RecentTrades from './RecentTrades';
import NewsFeed from './NewsFeed';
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

        // Ask server to subscribe to symbol (if supported)
        try { socket.emit && socket.emit('subscribe', selectedSymbol); } catch(e) {}

        return () => {
            socket.off('orderbook', handleOrderBook);
            socket.off('trade', handleTrade);
            socket.off('news', handleNews);
            socket.off('portfolioUpdate', handlePortfolioUpdate);
            socket.off('riskUpdate', handleRiskUpdate);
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
                                <div className="chart-container">
                                    <RealTimeChart symbol={selectedSymbol} />
                                </div>
                                <div className="chart-container">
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
                                            <strong className={((marketData?.[selectedSymbol]?.price || portfolio.positions.find(p => p.symbol === selectedSymbol).averagePrice) - portfolio.positions.find(p => p.symbol === selectedSymbol).averagePrice) * portfolio.positions.find(p => p.symbol === selectedSymbol).quantity >= 0 ? 'profit-text' : 'loss-text'} style={{ marginLeft: '5px', color: ((marketData?.[selectedSymbol]?.price || portfolio.positions.find(p => p.symbol === selectedSymbol).averagePrice) - portfolio.positions.find(p => p.symbol === selectedSymbol).averagePrice) * portfolio.positions.find(p => p.symbol === selectedSymbol).quantity >= 0 ? '#00c076' : '#e02424' }}>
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

                                        {aiSignal.aiSignal?.pipeline_trace && (
                                            <div className="pipeline-trace" style={{ marginTop: '20px', padding: '15px', background: '#2b3139', borderRadius: '8px', border: '1px solid #3b414d' }}>
                                                <h3 style={{ fontSize: '1.1em', marginBottom: '15px', borderBottom: '1px solid #444', paddingBottom: '10px' }}>🤖 AI Analysis Pipeline</h3>
                                                <div className="pipeline-steps" style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '12px', fontSize: '0.9em' }}>
                                                    <div className="step">
                                                        <span style={{ color: '#888', marginRight: '10px' }}>1. Preprocessing:</span>
                                                        <span>{aiSignal.aiSignal.pipeline_trace.preprocessing}</span>
                                                    </div>
                                                    <div className="step">
                                                        <span style={{ color: '#888', marginRight: '10px' }}>2. Features:</span>
                                                        <span style={{ background: '#1e222d', padding: '2px 6px', borderRadius: '4px', fontSize: '0.85em' }}>
                                                            {Array.isArray(aiSignal.aiSignal.pipeline_trace.features) ? aiSignal.aiSignal.pipeline_trace.features.join(', ') : 'N/A'}
                                                        </span>
                                                    </div>
                                                    <div className="step">
                                                        <span style={{ color: '#888', marginRight: '10px' }}>3. Model:</span>
                                                        <span>{aiSignal.aiSignal.pipeline_trace.model}</span>
                                                    </div>
                                                    <div className="step">
                                                        <span style={{ color: '#888', marginRight: '10px' }}>4. Signal:</span>
                                                        <span className={`signal-tag ${aiSignal.aiSignal.type === 'BUY' ? 'buy' : aiSignal.aiSignal.type === 'SELL' ? 'sell' : 'hold'}`}>
                                                            {aiSignal.aiSignal.type}
                                                        </span>
                                                        <span style={{ marginLeft: '10px', color: '#aaa' }}>({aiSignal.aiSignal.confidence}% Confidence)</span>
                                                    </div>
                                                    <div className="step">
                                                        <span style={{ color: '#888', marginRight: '10px' }}>5. Risk Check:</span>
                                                        <span style={{ color: aiSignal.aiSignal.pipeline_trace.risk_check === 'APPROVED' ? '#00c076' : '#ff6b6b', fontWeight: 'bold' }}>
                                                            {aiSignal.aiSignal.pipeline_trace.risk_check}
                                                        </span>
                                                    </div>
                                                    <div className="step">
                                                        <span style={{ color: '#888', marginRight: '10px' }}>6. Action:</span>
                                                        <span>
                                                            {aiSignal.aiSignal.recommended_action?.action} 
                                                            {aiSignal.aiSignal.recommended_action?.suggested_quantity ? ` (Qty: ${aiSignal.aiSignal.recommended_action.suggested_quantity})` : ''}
                                                        </span>
                                                    </div>
                                                    <div className="step">
                                                        <span style={{ color: '#888', marginRight: '10px' }}>7. Feedback:</span>
                                                        <span style={{ fontStyle: 'italic', color: '#aaa' }}>{aiSignal.aiSignal.pipeline_trace.feedback}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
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
                                    <span className={`value ${portfolio?.risk?.unrealizedPnL >= 0 ? 'profit-text' : 'loss-text'}`} style={{ color: portfolio?.risk?.unrealizedPnL >= 0 ? '#00c076' : '#e02424' }}>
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
