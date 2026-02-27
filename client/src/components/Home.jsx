import React, { useState, useEffect, useRef } from 'react';
import TradingViewChart from './TradingViewChart';
import './Home.css';

const TICKER_SYMBOLS = [
    { symbol: 'BTC-USD', price: 67833.6, change: -0.22, diff: -150.82, up: false },
    { symbol: 'ETH-USD', price: 1961.64, change: -0.33, diff: -6.49, up: false },
    { symbol: 'EUR/USD', price: 1.1782, change: 0.09, diff: 0.0010, up: true },
    { symbol: 'GBP/USD', price: 1.3479, change: 0.11, diff: 0.0015, up: true },
    { symbol: 'AAPL', price: 264.49, change: 1.50, diff: 3.91, up: true },
    { symbol: 'MSFT', price: 397.05, change: -0.35, diff: -1.41, up: false },
    { symbol: 'AMZN', price: 210.05, change: 2.53, diff: 5.19, up: true },
    { symbol: 'GOOGL', price: 178.35, change: 0.87, diff: 1.54, up: true },
    { symbol: 'TSLA', price: 248.90, change: -1.12, diff: -2.82, up: false },
    { symbol: 'NVDA', price: 875.40, change: 3.21, diff: 27.23, up: true },
];

export default function Home({ onGetStarted, onFeatureClick, onOpenAdmin }) {
    const [marketData, setMarketData] = useState({});
    const [loading, setLoading] = useState(true);
    const tickerRef = useRef(null);
    const [query, setQuery] = useState('');
    const [activeFilter, setActiveFilter] = useState('All');
    const [chartSymbol, setChartSymbol] = useState(null);
    const [chartOpen, setChartOpen] = useState(false);

    const handleFeatureClick = (featureName) => {
        if (onFeatureClick) {
            onFeatureClick(featureName);
        } else {
            onGetStarted();
        }
    };

    const nameMap = {
        AAPL: 'Apple Inc',
        TSLA: 'Tesla Inc',
        BTC: 'Bitcoin',
        GOLD: 'Gold',
        SILVER: 'Silver',
        SPX: 'S&P 500 Index',
        NDX: 'Nasdaq 100 Index',
        FTSE: 'FTSE 100 Index',
        DAX: 'DAX Index',
        N225: 'Nikkei 225 Index',
        SENSEX: 'BSE Sensex Index',
        NIFTY: 'Nifty 50 Index',
        EURUSD: 'Euro / US Dollar',
        GBPUSD: 'British Pound / US Dollar',
        USDJPY: 'US Dollar / Japanese Yen',
        AUDUSD: 'Australian Dollar / US Dollar',
        USDCAD: 'US Dollar / Canadian Dollar',
        OIL: 'Crude Oil',
        NGAS: 'Natural Gas'
    };

    const categoryOf = (sym) => {
        if (['AAPL','TSLA'].includes(sym)) return 'Stocks';
        if (['BTC'].includes(sym)) return 'Crypto';
        if (['GOLD','SILVER','OIL','NGAS'].includes(sym)) return 'Commodities';
        if (['SPX','NDX','FTSE','DAX','N225','SENSEX','NIFTY'].includes(sym)) return 'Indices';
        if (['EURUSD','GBPUSD','USDJPY','AUDUSD','USDCAD'].includes(sym)) return 'Forex';
        return 'Other';
    };

    const filters = ['All','Stocks','Forex','Crypto','Indices','Commodities'];

    useEffect(() => {
        const fetchMarketData = async () => {
            try {
                const response = await fetch('http://localhost:5001/api/market/ticker');
                const data = await response.json();
                setMarketData(data);
                setLoading(false);
            } catch (err) {
                setLoading(false);
            }
        };
        fetchMarketData();
        const interval = setInterval(fetchMarketData, 5000);
        return () => clearInterval(interval);
    }, []);

    return (
        <div className="home-container">

            {/* Ticker Bar */}
            <div className="ticker-bar">
                <div className="ticker-track" ref={tickerRef}>
                    {[...TICKER_SYMBOLS, ...TICKER_SYMBOLS].map((t, i) => (
                        <div key={i} className="ticker-item-bar">
                            <span className="t-symbol">{t.symbol}</span>
                            <span className="t-price">{t.price.toLocaleString()}</span>
                            <span className={`t-change ${t.up ? 'up' : 'down'}`}>
                                {t.up ? '▲' : '▼'} {Math.abs(t.change).toFixed(2)}% ({t.up ? '+' : ''}{t.diff})
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Navigation */}
            <nav className="navbar">
                <div className="nav-content">
                    <div className="logo">
                        <div className="logo-icon-wrap">
                            <span className="logo-spark">⚡</span>
                        </div>
                        <span className="logo-text">RealFinance</span>
                    </div>
                    <div className="nav-links">
                        <a href="#features">Features</a>
                        <a href="#market">Market</a>
                        <a href="#pricing">Pricing</a>
                        <a href="#about">About</a>
                        <a href="#" onClick={(e) => { e.preventDefault(); onOpenAdmin && onOpenAdmin(); }}>Admin</a>
                    </div>
                    <div className="nav-actions">
                        <button className="nav-register" onClick={onGetStarted}>Register</button>
                        <button className="nav-login" onClick={onGetStarted}>Login</button>
                    </div>
                </div>
            </nav>

            {/* Hero Section */}
            <section className="hero">
                <div className="hero-bg-lines"></div>
                <div className="hero-content">
                    <div className="hero-badge">🚀 Real-Time Market Intelligence</div>
                    <h1 className="hero-title">
                        Real Finance <span className="hero-highlight">Trading API</span>
                    </h1>
                    <p className="hero-subtitle">
                        Democratize Financial Data with the most powerful trading platform on the market.
                    </p>
                    <h2 className="hero-tagline">
                        Real-Time RESTful APIs and WebSocket for Stocks, Currencies, and Crypto.
                    </h2>
                    <p className="hero-desc">
                        Access real-time stock data, AI-powered trading signals, and institutional-grade market intelligence to supercharge your investments for <strong>FREE.</strong>
                    </p>
                    <div className="hero-btns">
                        <button className="btn-primary" onClick={onGetStarted}>Start Trading Now</button>
                        <button className="btn-outline" onClick={onGetStarted}>View Documentation</button>
                    </div>
                    <div className="hero-stats">
                        <div className="h-stat"><span className="h-num">10M+</span><span className="h-label">API Calls/Day</span></div>
                        <div className="h-stat-divider"></div>
                        <div className="h-stat"><span className="h-num">50+</span><span className="h-label">Exchanges</span></div>
                        <div className="h-stat-divider"></div>
                        <div className="h-stat"><span className="h-num">100K+</span><span className="h-label">Active Traders</span></div>
                    </div>
                </div>
                <div className="hero-visual">
                    <div className="chart-card">
                        <div className="chart-card-header">
                            <span className="cc-symbol">AAPL</span>
                            <span className="cc-price up">$264.49</span>
                            <span className="cc-change up">▲ 1.50%</span>
                        </div>
                        <svg viewBox="0 0 300 120" className="hero-svg">
                            <defs>
                                <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#764ba2" stopOpacity="0.3" />
                                    <stop offset="100%" stopColor="#764ba2" stopOpacity="0" />
                                </linearGradient>
                            </defs>
                            <polygon points="0,120 0,90 30,80 60,85 90,70 120,60 150,50 180,45 210,35 240,30 270,20 300,10 300,120" fill="url(#areaGrad)" />
                            <polyline points="0,90 30,80 60,85 90,70 120,60 150,50 180,45 210,35 240,30 270,20 300,10" fill="none" stroke="#764ba2" strokeWidth="2" />
                            <circle cx="300" cy="10" r="4" fill="#00c076" />
                        </svg>
                    </div>

                    <div className="mini-cards">
                        <div className="mini-card">
                            <span className="mc-sym">BTC</span>
                            <span className="mc-val down">$67,833</span>
                            <span className="mc-pct down">▼ 0.22%</span>
                        </div>
                        <div className="mini-card">
                            <span className="mc-sym">ETH</span>
                            <span className="mc-val down">$1,961</span>
                            <span className="mc-pct down">▼ 0.33%</span>
                        </div>
                        <div className="mini-card">
                            <span className="mc-sym">NVDA</span>
                            <span className="mc-val up">$875.40</span>
                            <span className="mc-pct up">▲ 3.21%</span>
                        </div>
                        <div className="mini-card">
                            <span className="mc-sym">TSLA</span>
                            <span className="mc-val down">$248.90</span>
                            <span className="mc-pct down">▼ 1.12%</span>
                        </div>
                    </div>
                </div>
            </section>

            {/* Symbol Search */}
            <section className="symbol-search">
                <div className="search-bar">
                    <input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Symbol, ISIN, or CUSIP"
                    />
                    {query && <button className="clear-btn" onClick={() => setQuery('')}>Clear</button>}
                </div>
                <div className="filter-chips">
                    {filters.map(f => (
                        <button
                            key={f}
                            className={`chip ${activeFilter === f ? 'active' : ''}`}
                            onClick={() => setActiveFilter(f)}
                        >
                            {f}
                        </button>
                    ))}
                </div>
                <div className="search-results">
                    {(!query || !query.trim()) ? (
                        <div className="search-empty">
                            Start typing to search markets
                        </div>
                    ) : (
                    Object.entries(marketData)
                        .map(([symbol, data]) => ({
                            symbol,
                            name: nameMap[symbol] || symbol,
                            category: categoryOf(symbol),
                            price: typeof data?.price === 'number' ? data.price : null,
                            exchange: (categoryOf(symbol) === 'Stocks') ? 'NYSE' :
                                      (categoryOf(symbol) === 'Forex') ? 'FX' :
                                      (categoryOf(symbol) === 'Crypto') ? 'CRYPTO' :
                                      (categoryOf(symbol) === 'Indices') ? 'IDX' :
                                      (categoryOf(symbol) === 'Commodities') ? 'CMDTY' : 'MKT'
                        }))
                        .filter(row => (activeFilter === 'All' || row.category === activeFilter))
                        .filter(row => {
                            if (!query.trim()) return false;
                            const q = query.trim().toLowerCase();
                            return row.symbol.toLowerCase().includes(q) || row.name.toLowerCase().includes(q);
                        })
                        .slice(0, 30)
                        .map((row, i) => (
                            <div
                                key={i}
                                className="search-row"
                                onClick={() => { setChartSymbol(row.symbol); setChartOpen(true); }}
                            >
                                <div className="sr-left">
                                    <div className="sr-icon">{row.symbol.charAt(0)}</div>
                                    <div className="sr-texts">
                                        <div className="sr-symbol">{row.symbol}</div>
                                        <div className="sr-name">{row.name}</div>
                                    </div>
                                </div>
                                <div className="sr-right">
                                    <span className="sr-price">{row.price ? `$${row.price.toFixed(2)}` : '—'}</span>
                                    <span className="sr-tag">{row.category}</span>
                                    <span className="sr-ex">{row.exchange}</span>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </section>

            {/* Chart Overlay inside Home */}
            {chartOpen && (
                <div className="home-chart-overlay">
                    <div className="hc-topbar">
                        <div className="hc-left">
                            <span className="hc-symbol">{chartSymbol}</span>
                            <span className="hc-price">
                                {typeof marketData?.[chartSymbol]?.price === 'number'
                                    ? `$${marketData[chartSymbol].price.toFixed(2)}`
                                    : '—'}
                            </span>
                        </div>
                        <div className="hc-actions">
                            <button className="btn btn-light btn-sm" onClick={() => setChartOpen(false)}>✕ Close</button>
                        </div>
                    </div>
                    <div className="hc-wrap">
                        <TradingViewChart
                            symbol={chartSymbol}
                            currentPrice={marketData?.[chartSymbol]?.price}
                        />
                    </div>
                </div>
            )}

            {/* Live Market Data */}
            <section className="market-section" id="market">
                <div className="section-header">
                    <h2>📊 Live Market Data</h2>
                    <p>Real-time prices from global markets, updated every 5 seconds</p>
                </div>
                <div className="market-grid">
                    {loading ? (
                        <div className="loading-pulse">
                            {[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="skeleton-card"></div>)}
                        </div>
                    ) : (
                        Object.entries(marketData).map(([symbol, data]) => {
                            const trend = data && typeof data.trend === 'number' ? data.trend : 0;
                            const priceDisplay = data && typeof data.price === 'number' ? `$${data.price.toFixed(2)}` : '—';
                            const liquidity = data && (data.liquidity !== undefined) ? data.liquidity : '-';
                            const volatility = data && typeof data.volatility === 'number' ? `${(data.volatility * 100).toFixed(2)}%` : '-';

                            return (
                                <div
                                    key={symbol}
                                    className="market-card"
                                    onClick={() => { setChartSymbol(symbol); setChartOpen(true); }}
                                >
                                    <div className="mc-header">
                                        <span className="mc-symbol">{symbol}</span>
                                        <span className={`mc-badge ${trend >= 0 ? 'badge-up' : 'badge-down'}`}>
                                            {trend >= 0 ? '▲' : '▼'} {Math.abs(trend * 100).toFixed(2)}%
                                        </span>
                                    </div>
                                    <div className="mc-price">{priceDisplay}</div>
                                    <div className="mc-meta">
                                        <span>Vol: {liquidity} units</span>
                                        <span>Volatility: {volatility}</span>
                                    </div>
                                    <div className={`mc-bar ${trend >= 0 ? 'bar-up' : 'bar-down'}`}></div>
                                </div>
                            );
                        })
                    )}
                </div>
            </section>

            {/* Features Section */}
            <section className="features" id="features">
                <div className="section-header">
                    <h2>✨ Powerful Features</h2>
                    <p>Everything you need to trade like a professional</p>
                </div>
                <div className="features-grid">
                    {[
                        { icon: '🤖', title: 'AI Trading Signals', desc: 'Get BUY/SELL/HOLD recommendations powered by advanced machine learning analysis with confidence scores.', id: 'ai-signals' },
                        { icon: '📊', title: 'Real-Time Charts', desc: 'Professional candlestick charts with live price updates, technical indicators, and pattern recognition.', id: 'charts' },
                        { icon: '💼', title: 'Portfolio Management', desc: 'Track all your positions, monitor unrealized P&L, and manage your entire trading account in one place.', id: 'portfolio' },
                        { icon: '📰', title: 'Market News', desc: 'Stay ahead with real-time financial news, earnings reports, and market sentiment analysis.', id: 'news' },
                        { icon: '⚡', title: 'WebSocket Streaming', desc: 'Ultra-low latency live price streams for instant trade execution and real-time market alerts.', id: 'websocket' },
                        { icon: '🔐', title: 'Bank-Grade Security', desc: 'JWT authentication, encrypted data storage, and enterprise-level security for your peace of mind.', id: 'security' },
                    ].map((f, i) => (
                        <button 
                            key={i} 
                            className="feature-card" 
                            onClick={() => handleFeatureClick(f.id)}
                            style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 0 }}
                        >
                            <div className="feature-icon">{f.icon}</div>
                            <h3>{f.title}</h3>
                            <p>{f.desc}</p>
                        </button>
                    ))}
                </div>
            </section>

            {/* Explore Data Section */}
            <section className="explore-data">
                <div className="section-header">
                    <h2>Explore our data</h2>
                    <p>Learn how our institutional-grade financial data can help power your next application and trading system.</p>
                </div>
                <div className="explore-grid">
                    <div className="explore-card">
                        <img src="/assets/images/explore-1.jpg" alt="Institutional Data" />
                    </div>
                    <div className="explore-card">
                        <img src="/assets/images/explore-2.jpg" alt="Market Analysis" />
                    </div>
                    <div className="explore-card">
                        <img src="/assets/images/explore-3.jpg" alt="Advanced Analytics" />
                    </div>
                    <div className="explore-card">
                        <div className="explore-overlay">
                            <h3>4Q'19<br/>Earnings<br/>Presentation</h3>
                            <p>February 11, 2020</p>
                            <div className="explore-logo">ondeck</div>
                        </div>
                        <img src="/assets/images/explore-4.jpg" alt="Earnings Reports" />
                    </div>
                </div>
            </section>

            {/* Stats Section */}
            <section className="stats-section">
                <div className="stats-grid">
                    <div className="stat-item"><div className="stat-num">10,000+</div><div className="stat-label">Stocks Covered</div></div>
                    <div className="stat-item"><div className="stat-num">5,000+</div><div className="stat-label">Cryptocurrencies</div></div>
                    <div className="stat-item"><div className="stat-num">150+</div><div className="stat-label">Forex Pairs</div></div>
                    <div className="stat-item"><div className="stat-num">99.9%</div><div className="stat-label">Uptime SLA</div></div>
                </div>
            </section>

            {/* CTA */}
            <section className="cta">
                <div className="cta-content">
                    <h2>Ready to Start Trading?</h2>
                    <p>Join 100,000+ traders using AI-powered signals to beat the market</p>
                    <div className="cta-btns">
                        <button className="btn-primary" onClick={onGetStarted}>Create Free Account</button>
                        <button className="btn-outline" onClick={onGetStarted}>Get Free API Key</button>
                    </div>
                    <div style={{ marginTop: 20 }}>
                        <form onSubmit={async (e) => {
                            e.preventDefault();
                            const fd = new FormData(e.currentTarget);
                            const payload = {
                                name: fd.get('name'),
                                email: fd.get('email'),
                                message: fd.get('message')
                            };
                            try {
                                await fetch('http://localhost:5001/api/contact', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify(payload)
                                });
                                alert('Message sent');
                                e.currentTarget.reset();
                            } catch (err) { alert('Failed to send'); }
                        }}>
                            <div style={{ display: 'grid', gap: 10, gridTemplateColumns: '1fr 1fr', marginBottom: 10 }}>
                                <input name="name" placeholder="Your Name" required style={{ padding: 10, borderRadius: 6 }} />
                                <input name="email" placeholder="Your Email" required style={{ padding: 10, borderRadius: 6 }} />
                            </div>
                            <textarea name="message" placeholder="Your Message" rows={4} required style={{ width: '100%', padding: 10, borderRadius: 6 }} />
                            <div style={{ marginTop: 10 }}>
                                <button className="btn-primary" type="submit">Send Message</button>
                            </div>
                        </form>
                    </div>
                </div>
            </section>

            {/* Footer */}
            <footer className="footer">
                <div className="footer-content">
                    <div className="footer-brand">
                        <div className="logo"><span className="logo-spark">⚡</span><span className="logo-text">RealFinance</span></div>
                        <p>AI-powered trading platform for everyone. Real-time data, professional tools.</p>
                    </div>
                    <div className="footer-links">
                        <div className="footer-col">
                            <h4>Platform</h4>
                            <a href="#features">Features</a>
                            <a href="#market">Market Data</a>
                            <a href="#pricing">Pricing</a>
                        </div>
                        <div className="footer-col">
                            <h4>Resources</h4>
                            <a href="#">Documentation</a>
                            <a href="#">API Reference</a>
                            <a href="#">Support</a>
                        </div>
                        <div className="footer-col">
                            <h4>Company</h4>
                            <a href="#about">About Us</a>
                            <a href="#">Blog</a>
                            <a href="#">Careers</a>
                        </div>
                    </div>
                </div>
                <div className="footer-bottom">
                    <p>© 2026 RealFinance. All rights reserved.</p>
                    <div className="footer-bottom-links">
                        <a href="#">Privacy Policy</a>
                        <a href="#">Terms of Service</a>
                    </div>
                </div>
            </footer>
        </div>
    );
}
