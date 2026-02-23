import React, { useEffect, useRef, useState } from 'react';
import { createChart, CandlestickSeries } from 'lightweight-charts';

const generateCandlestickData = (basePrice = 150) => {
    const data = [];
    let price = basePrice;
    const now = Math.floor(Date.now() / 1000);
    for (let i = 89; i >= 0; i--) {
        const open = price + (Math.random() - 0.5) * 2;
        const close = open + (Math.random() - 0.5) * 3;
        const high = Math.max(open, close) + Math.random() * 1.5;
        const low = Math.min(open, close) - Math.random() * 1.5;
        data.push({
            time: now - i * 60,
            open: parseFloat(open.toFixed(2)),
            high: parseFloat(high.toFixed(2)),
            low: parseFloat(low.toFixed(2)),
            close: parseFloat(close.toFixed(2)),
        });
        price = close;
    }
    return data;
};

const TradingViewChart = ({ data, symbol = 'AAPL' }) => {
    const chartContainerRef = useRef();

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
                        const formatted = json.map(c => ({ time: Math.floor(new Date(c.timestamp).getTime() / 1000), open: c.open, high: c.high, low: c.low, close: c.close }));
                        candleSeries.setData(formatted);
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

    return <div ref={chartContainerRef} style={{ width: '100%', height: '100%', minHeight: '300px' }} />;
};

export default TradingViewChart;
