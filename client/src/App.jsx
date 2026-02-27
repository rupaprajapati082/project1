import React, { useState, useEffect } from 'react';
import io from 'socket.io-client';
import axios from 'axios';
import 'bootstrap/dist/css/bootstrap.min.css';
import './index.css';

import Home from './components/Home';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import AdminDashboard from './components/AdminDashboard';
import { AuthProvider, useAuth } from './context/AuthContext';
import TradingViewChart from './components/TradingViewChart';
import OrderBook from './components/OrderBook';
import OrderForm from './components/OrderForm';
import RecentTrades from './components/RecentTrades';
import NewsFeed from './components/NewsFeed';

const socket = io('http://localhost:5001');

// Main App Router Component
function AppRouter() {
  const { user } = useAuth();
  const [currentView, setCurrentView] = useState('home'); // 'home', 'login', 'dashboard'
  const [selectedFeature, setSelectedFeature] = useState(null);

  useEffect(() => {
    if (user) {
      if (user.role === 'admin') {
        setCurrentView('admin');
      } else {
        setCurrentView('dashboard');
      }
    }
  }, [user]);

  const handleGetStarted = () => {
    setCurrentView('login');
  };

  const handleGoHome = () => {
    setCurrentView('home');
    setSelectedFeature(null);
  };

  const handleOpenAdmin = () => {
    setCurrentView('admin');
  };

  const handleFeatureClick = (featureName) => {
    if (user) {
      setSelectedFeature(featureName);
      setCurrentView('dashboard');
    } else {
      setCurrentView('login');
    }
  };

  return (
    <div className="app-container">
      {currentView === 'home' && <Home onGetStarted={handleGetStarted} onFeatureClick={handleFeatureClick} onOpenAdmin={handleOpenAdmin} />}
      {currentView === 'login' && <Login onBackHome={handleGoHome} />}
      {currentView === 'dashboard' && <Dashboard onLogout={handleGoHome} socket={socket} selectedFeature={selectedFeature} />}
      {currentView === 'admin' && <AdminDashboard onBackHome={handleGoHome} />}
    </div>
  );
}

function App() {
  const [ticker, setTicker] = useState({ price: 150.42 });
  const [bids, setBids] = useState([]);
  const [asks, setAsks] = useState([]);
  const [trades, setTrades] = useState([]);
  const [candles, setCandles] = useState([]);
  const [news, setNews] = useState(null);
  const [symbol, setSymbol] = useState('AAPL');
  const [portfolio, setPortfolio] = useState({ user: { balance: 100000 }, positions: [] });
  const [userId, setUserId] = useState('65d4b4a1c5d4b4a1c5d4b4a1');

  useEffect(() => {
    fetchData(symbol);
    fetchPortfolio();

    socket.on('ticker', (data) => {
      if (data.symbol === symbol) setTicker(data);
    });

    socket.on('orderbook', (data) => {
      if (data.symbol === symbol) {
        setBids(data.bids);
        setAsks(data.asks);
      }
    });

    socket.on('trade', (trade) => {
      if (trade.symbol === symbol) {
        setTrades(prev => [trade, ...prev].slice(0, 50));
        fetchPortfolio();
      }
    });

    socket.on('candle', (candle) => {
      if (candle.symbol === symbol) {
        setCandles(prev => [...prev, candle]);
      }
    });

    socket.on('news', (data) => setNews(data));

    return () => {
      socket.off('ticker');
      socket.off('orderbook');
      socket.off('trade');
      socket.off('candle');
      socket.off('news');
    };
  }, [symbol]);

  const fetchData = (sym) => {
    axios.get(`http://localhost:5001/api/market/candles/${sym}`)
      .then(res => setCandles(res.data))
      .catch(err => console.error('Fetch candles failed', err));
  };

  const fetchPortfolio = () => {
    axios.get(`http://localhost:5001/api/users/${userId}/portfolio`)
      .then(res => {
        if (res.data) setPortfolio(res.data);
      })
      .catch(err => console.error('Fetch portfolio failed', err));
  };

  const handlePlaceOrder = (order) => {
    axios.post('http://localhost:5001/api/orders', {
      ...order,
      symbol: symbol,
      userId: userId
    }).catch(err => {
      console.error(err);
      alert(err.response?.data?.error || 'Order failed');
    });
  };

  const currentPos = portfolio.positions?.find(p => p.symbol === symbol);

  return (
    <div className="dashboard-container">
      <header className="header justify-content-between">
        <div className="d-flex align-items-center">
          <h4 className="m-0 me-4 text-success fw-bold">MARKET SIM</h4>
          <select
            className="bg-dark text-white border-0 fw-bold me-3"
            style={{ outline: 'none', cursor: 'pointer' }}
            value={symbol}
            onChange={e => setSymbol(e.target.value)}
          >
            <option value="AAPL">AAPL / USDT</option>
            <option value="TSLA">TSLA / USDT</option>
            <option value="BTC">BTC / USDT</option>
            <option value="GOLD">GOLD / USDT</option>
          </select>
          <span className={`fw-bold ${ticker.price > 150 ? 'market-buy' : 'market-sell'}`}>
            {ticker.price?.toFixed(2)}
          </span>
        </div>
        <div className="text-secondary small d-flex gap-4">
          <div>Balance: <span className="text-white">${portfolio?.user?.balance?.toLocaleString(undefined, { minimumFractionDigits: 2 }) || '0.00'}</span></div>
          <div>Equity: <span className="text-success">${((portfolio?.user?.balance || 0) + (currentPos?.quantity * ticker.price || 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span></div>
        </div>
      </header>

      <main className="chart-area border-top border-secondary d-flex flex-column">
        <div className="flex-grow-1">
          <TradingViewChart data={candles.map(c => ({
            time: new Date(c.timestamp).getTime() / 1000,
            open: c.open,
            high: c.high,
            low: c.low,
            close: c.close
          }))} />
        </div>
        <NewsFeed news={news} />
      </main>

      <section className="order-book border-top border-secondary overflow-hidden">
        <OrderBook bids={bids} asks={asks} />
      </section>

      <section className="order-entry border-top border-secondary">
        <OrderForm onPlaceOrder={handlePlaceOrder} />
        <div className="px-3 py-2 border-top border-secondary mt-2">
          <div className="card-title p-0 mb-2">My Position</div>
          {currentPos?.quantity ? (
            <div className="small">
              <div className="d-flex justify-content-between">
                <span>Size:</span>
                <span className={currentPos.quantity > 0 ? 'text-success' : 'text-danger'}>
                  {currentPos.quantity} {symbol}
                </span>
              </div>
              <div className="d-flex justify-content-between">
                <span>Avg Price:</span>
                <span>{currentPos.averagePrice ? currentPos.averagePrice.toFixed(2) : '—'}</span>
              </div>
              <div className="d-flex justify-content-between">
                <span>Unrealized PnL:</span>
                <span className={((ticker?.price ?? 0) - (currentPos?.averagePrice ?? 0)) * currentPos.quantity >= 0 ? 'text-success' : 'text-danger'}>
                  ${(((ticker?.price ?? 0) - (currentPos?.averagePrice ?? 0)) * currentPos.quantity).toFixed(2)}
                </span>
              </div>
            </div>
          ) : <div className="text-secondary small">No open positions</div>}
        </div>
      </section>

      <section className="trades-feed border-top border-secondary overflow-hidden">
        <RecentTrades trades={trades} />
      </section>
    </div>
  );
}

function AppWithAuth() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}

export default AppWithAuth;
