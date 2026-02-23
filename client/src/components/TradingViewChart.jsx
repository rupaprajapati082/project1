import React, { useEffect, useRef, useState } from 'react';
import { createChart, CandlestickSeries } from 'lightweight-charts';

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

const TradingViewChart = ({ data, symbol = 'AAPL', currentPrice }) => {
    const chartContainerRef = useRef();
    const seriesRef = useRef();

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
            timeScale: { borderColor: '#2b3139' },
        });

        const candleSeries = chart.addSeries(CandlestickSeries, {
            upColor: '#00c076',
            downColor: '#e02424',
            borderDownColor: '#e02424',
            borderUpColor: '#00c076',
            wickDownColor: '#e02424',
            wickUpColor: '#00c076',
        });
        
        seriesRef.current = candleSeries;

        // Use provided data or fall back to generated mock data
        const initialData = Array.isArray(data) && data.length > 0
            ? data
            : generateCandlestickData(150 + Math.random() * 100);

        candleSeries.setData(initialData);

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
                                close: c.close 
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
            } catch (err) {
                // If update fails (e.g. time < lastBar time), we ignore it to prevent crash
                // This can happen if server time > client time or async data loading race condition
                console.warn("Chart update skipped:", err.message);
            }
        }
    }, [currentPrice]);

    return <div ref={chartContainerRef} style={{ width: '100%', height: '100%', minHeight: '300px' }} />;
};

export default TradingViewChart;
