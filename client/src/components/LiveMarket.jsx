import React, { useEffect, useState } from 'react';
import './LiveMarket.css';

export default function LiveMarket({ apiBase = 'http://localhost:5001' }) {
    const [crypto, setCrypto] = useState(null);
    const [fx, setFx] = useState(null);
    const [stocks, setStocks] = useState({});
    const [loading, setLoading] = useState(true);

    const fetchCrypto = async () => {
        try {
            const res = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd&include_24hr_change=true');
            const j = await res.json();
            setCrypto(j);
        } catch (e) {
            console.error('Crypto fetch error', e.message || e);
            setCrypto(null);
        }
    };

    const fetchFx = async () => {
        try {
            const res = await fetch('https://api.frankfurter.app/latest?from=EUR&to=USD');
            const j = await res.json();
            setFx(j);
        } catch (e) {
            console.error('FX fetch error', e.message || e);
            setFx(null);
        }
    };

    const fetchStock = async (symbol) => {
        try {
            const res = await fetch(`${apiBase}/api/real-data/quote/${symbol}`);
            if (!res.ok) throw new Error('no-data');
            const j = await res.json();
            return j.marketData || null;
        } catch (e) {
            return null;
        }
    };

    const fetchAll = async () => {
        setLoading(true);
        await Promise.all([fetchCrypto(), fetchFx()]);
        const s = {};
        const stockSymbols = ['AAPL', 'TSLA'];
        await Promise.all(stockSymbols.map(async (sym) => {
            const d = await fetchStock(sym);
            if (d) s[sym] = d;
        }));
        setStocks(s);
        setLoading(false);
    };

    useEffect(() => {
        fetchAll();
        const iv = setInterval(fetchAll, 5000);
        return () => clearInterval(iv);
    }, []);

    return (
        <div className="live-market">
            <div className="live-market-header">📈 Live Market Data</div>
            <div className="live-grid">
                <div className="live-card">
                    <div className="live-title">Bitcoin (BTC)</div>
                    {crypto && crypto.bitcoin ? (
                        <div className="live-value">${Number(crypto.bitcoin.usd).toLocaleString(undefined, {maximumFractionDigits:2})}</div>
                    ) : <div className="live-value muted">—</div>}
                    <div className="live-sub">24h {crypto && crypto.bitcoin ? `${crypto.bitcoin.usd_24h_change?.toFixed(2) || 0}%` : ''}</div>
                </div>

                <div className="live-card">
                    <div className="live-title">Ethereum (ETH)</div>
                    {crypto && crypto.ethereum ? (
                        <div className="live-value">${Number(crypto.ethereum.usd).toLocaleString(undefined, {maximumFractionDigits:2})}</div>
                    ) : <div className="live-value muted">—</div>}
                    <div className="live-sub">24h {crypto && crypto.ethereum ? `${crypto.ethereum.usd_24h_change?.toFixed(2) || 0}%` : ''}</div>
                </div>

                <div className="live-card">
                    <div className="live-title">EUR → USD</div>
                    {fx && fx.rates && fx.rates.USD ? (
                        <div className="live-value">{Number(fx.rates.USD).toFixed(4)}</div>
                    ) : <div className="live-value muted">—</div>}
                    <div className="live-sub">{fx?.date ? fx.date : ''}</div>
                </div>

                {['AAPL','TSLA'].map(sym => (
                    <div key={sym} className="live-card">
                        <div className="live-title">{sym}</div>
                        {stocks[sym] ? (
                            <div className="live-value">${Number(stocks[sym].price).toLocaleString(undefined, {maximumFractionDigits:2})}</div>
                        ) : (
                            <div className="live-value muted">Unavailable</div>
                        )}
                        <div className="live-sub">{stocks[sym]?.source || 'source: server'}</div>
                    </div>
                ))}
            </div>
            <div className="live-note">{loading ? 'Updating…' : 'Updated'}</div>
        </div>
    );
}
