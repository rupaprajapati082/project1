import React, { useEffect, useRef, useState } from 'react';
import { createChart, CandlestickSeries, LineSeries, HistogramSeries } from 'lightweight-charts';

const generateCandlestickData = (basePrice = 150) => {
    const data = [];
    let price = basePrice;
    const now = Math.floor(Date.now() / 1000);
    const nowMinute = now - (now % 60);
    for (let i = 89; i >= 0; i--) {
        const open = price + (Math.random() - 0.5) * 2;
        const close = open + (Math.random() - 0.5) * 3;
        const high = Math.max(open, close) + Math.random() * 1.5;
        const low = Math.min(open, close) - Math.random() * 1.5;
        data.push({
            time: nowMinute - i * 60,
            open: parseFloat(open.toFixed(2)),
            high: parseFloat(high.toFixed(2)),
            low: parseFloat(low.toFixed(2)),
            close: parseFloat(close.toFixed(2)),
        });
        price = close;
    }
    return data;
};

const TradingViewChart = ({ data, symbol = 'AAPL', currentPrice, onWide, onGrid, onFull }) => {
    const chartContainerRef = useRef();
    const seriesRef = useRef();
    const smaRef = useRef();
    const bbUpperRef = useRef();
    const bbLowerRef = useRef();
    const volRef = useRef();
    const candlesRef = useRef([]);
    const [showSMA, setShowSMA] = useState(true);
    const [showBB, setShowBB] = useState(true);
    const [showVol, setShowVol] = useState(true);

    useEffect(() => {
        if (!chartContainerRef.current) return;

        const chart = createChart(chartContainerRef.current, {
            width: chartContainerRef.current.clientWidth,
            height: chartContainerRef.current.clientHeight || 300,
            layout: {
                background: { color: '#0b0e11' },
                textColor: '#848e9c',
            },
            grid: {
                vertLines: { color: '#1f2226' },
                horzLines: { color: '#1f2226' },
            },
            crosshair: { mode: 0 },
            rightPriceScale: { borderColor: '#2b3139' },
            leftPriceScale: { visible: true, borderColor: '#2b3139' },
            timeScale: { borderColor: '#2b3139' },
        });

        const candleSeries = chart.addSeries(CandlestickSeries, {
            upColor: '#764ba2',
            downColor: '#e02424',
            borderDownColor: '#e02424',
            borderUpColor: '#764ba2',
            wickDownColor: '#e02424',
            wickUpColor: '#764ba2',
        });
        
        seriesRef.current = candleSeries;

        // Indicator series (created once) - use generic addSeries for compatibility
        smaRef.current = chart.addSeries(LineSeries, { color: '#00c076', lineWidth: 2 });
        bbUpperRef.current = chart.addSeries(LineSeries, { color: '#2962ff', lineWidth: 1, lineStyle: 0, priceLineVisible: false });
        bbLowerRef.current = chart.addSeries(LineSeries, { color: '#2962ff', lineWidth: 1, lineStyle: 0, priceLineVisible: false });
        volRef.current = chart.addSeries(HistogramSeries, {
            priceScaleId: 'left',
            color: '#888',
            priceFormat: { type: 'volume' },
            base: 0
        });

        // Use provided data or fall back to generated mock data
        const initialData = Array.isArray(data) && data.length > 0
            ? data
            : generateCandlestickData(150 + Math.random() * 100);

        candleSeries.setData(initialData);
        candlesRef.current = initialData;
        recomputeIndicators();

        // If no data provided, try fetching historical candles for the symbol
        if ((!Array.isArray(data) || data.length === 0) && symbol) {
            (async () => {
                try {
                    const res = await fetch(`http://localhost:5001/api/market/candles/${symbol}`);
                    const json = await res.json();
                    if (Array.isArray(json) && json.length > 0) {
                        const formatted = json
                            .map(c => ({ 
                                time: Math.floor(new Date(c.timestamp).getTime() / 1000), 
                                open: c.open, 
                                high: c.high, 
                                low: c.low, 
                                close: c.close,
                                volume: c.volume ?? Math.max(100, Math.abs(c.close - c.open) * 1000)
                            }))
                            .sort((a, b) => a.time - b.time); // Ensure sorted
                        
                        // Remove duplicates
                        const uniqueData = [];
                        let lastTime = -1;
                        for(const item of formatted) {
                            if(item.time > lastTime) {
                                uniqueData.push(item);
                                lastTime = item.time;
                            }
                        }
                        
                        candleSeries.setData(uniqueData);
                        candlesRef.current = uniqueData;
                        recomputeIndicators();
                    }
                } catch (e) {
                    console.error('Error fetching candle data for symbol', symbol, e);
                }
            })();
        }

        const handleResize = () => {
            if (chartContainerRef.current) {
                chart.applyOptions({ width: chartContainerRef.current.clientWidth });
            }
        };

        window.addEventListener('resize', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
            chart.remove();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [data, symbol]);

    // Update last candle with current price
    useEffect(() => {
        if (currentPrice && seriesRef.current) {
            const now = Math.floor(Date.now() / 1000);
            const time = now - (now % 60); 

            try {
                seriesRef.current.update({
                    time: time,
                    close: currentPrice,
                    // If it's a new bar, we ideally need O/H/L/C, but lightweight-charts might auto-fill or we can just set all to currentPrice
                });
                // Update local ref for indicators best-effort
                const arr = candlesRef.current.slice();
                const last = arr[arr.length - 1];
                if (last && last.time === time) {
                    last.close = currentPrice;
                } else {
                    arr.push({ time, open: currentPrice, high: currentPrice, low: currentPrice, close: currentPrice, volume: 0 });
                }
                candlesRef.current = arr;
                recomputeIndicators();
            } catch (err) {
                // If update fails (e.g. time < lastBar time), we ignore it to prevent crash
                // This can happen if server time > client time or async data loading race condition
                console.warn("Chart update skipped:", err.message);
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentPrice]);

    // Recompute and render indicators
    const recomputeIndicators = () => {
        const candles = candlesRef.current || [];
        if (!candles.length) return;

        const closes = candles.map(c => ({ time: c.time, value: c.close }));
        const vol = candles.map(c => ({
            time: c.time,
            value: c.volume ?? Math.max(100, Math.abs((c.close ?? 0) - (c.open ?? 0)) * 800),
            color: (c.close ?? 0) >= (c.open ?? 0) ? '#00c076' : '#e02424'
        }));

        const sma20 = movingAverage(candles, 20);
        const { upper, lower } = bollingerBands(candles, 20, 2);

        if (smaRef.current) smaRef.current.setData(showSMA ? sma20 : []);
        if (bbUpperRef.current) bbUpperRef.current.setData(showBB ? upper : []);
        if (bbLowerRef.current) bbLowerRef.current.setData(showBB ? lower : []);
        if (volRef.current) volRef.current.setData(showVol ? vol : []);
    };

    useEffect(() => { recomputeIndicators(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [showSMA, showBB, showVol]);

    const movingAverage = (candles, period) => {
        const out = [];
        let sum = 0;
        const q = [];
        for (const c of candles) {
            const v = c.close;
            q.push({ time: c.time, v });
            sum += v;
            if (q.length > period) sum -= q.shift().v;
            if (q.length === period) out.push({ time: c.time, value: sum / period });
        }
        return out;
    };

    const bollingerBands = (candles, period, k) => {
        const sma = movingAverage(candles, period);
        const outUpper = [];
        const outLower = [];
        for (let i = period - 1; i < candles.length; i++) {
            const slice = candles.slice(i - period + 1, i + 1).map(c => c.close);
            const mean = sma[i - period + 1]?.value;
            if (mean == null) continue;
            const variance = slice.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / period;
            const std = Math.sqrt(variance);
            outUpper.push({ time: candles[i].time, value: mean + k * std });
            outLower.push({ time: candles[i].time, value: mean - k * std });
        }
        return { upper: outUpper, lower: outLower };
    };

    return (
        <div ref={chartContainerRef} style={{ width: '100%', height: '100%', minHeight: '300px', position: 'relative' }}>
            <div style={{
                position: 'absolute',
                left: 10,
                right: 10,
                top: 10,
                zIndex: 10,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8
            }}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <label style={controlLabelStyle}>
                        <input type="checkbox" checked={showSMA} onChange={e => setShowSMA(e.target.checked)} />
                        <span style={{ marginLeft: 6 }}>SMA</span>
                    </label>
                    <label style={controlLabelStyle}>
                        <input type="checkbox" checked={showBB} onChange={e => setShowBB(e.target.checked)} />
                        <span style={{ marginLeft: 6 }}>Bollinger</span>
                    </label>
                    <label style={controlLabelStyle}>
                        <input type="checkbox" checked={showVol} onChange={e => setShowVol(e.target.checked)} />
                        <span style={{ marginLeft: 6 }}>Volume</span>
                    </label>
                    {onWide && <button onClick={onWide} style={controlButtonStyle}>Wide</button>}
                    {onGrid && <button onClick={onGrid} style={controlButtonStyle}>Grid</button>}
                    {onFull && <button onClick={onFull} style={controlButtonStyle}>Full</button>}
                </div>
                <div style={{
                    background: '#131722',
                    color: '#d1d4dc',
                    padding: '6px 10px',
                    borderRadius: 6,
                    border: '1px solid #2b3139',
                    fontSize: 14,
                    fontWeight: 700
                }}>
                    {symbol}: {typeof currentPrice === 'number' ? `$${currentPrice.toFixed(2)}` : '—'}
                </div>
            </div>
        </div>
    );
};

const controlLabelStyle = {
    background: '#131722',
    color: '#d1d4dc',
    padding: '4px 8px',
    borderRadius: 6,
    border: '1px solid #2b3139',
    fontSize: 12,
    display: 'flex',
    alignItems: 'center'
};

const controlButtonStyle = {
    background: '#2b3139',
    color: '#d1d4dc',
    padding: '6px 10px',
    borderRadius: 6,
    border: '1px solid #2b3139',
    fontSize: 12,
    fontWeight: 700,
    cursor: 'pointer'
};

export default TradingViewChart;
