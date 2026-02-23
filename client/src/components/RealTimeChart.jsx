import React, { useState, useEffect } from 'react';
import './RealTimeChart.css';

const RealTimeChart = ({ symbol = 'AAPL' }) => {
    const [chartData, setChartData] = useState([]);
    const [stats, setStats] = useState({
        currentPrice: 0,
        highPrice: 0,
        lowPrice: 0,
        change: 0,
        changePercent: 0,
        volume: 0,
    });
    const [loading, setLoading] = useState(true);

    // Fetch real-time data
    useEffect(() => {
        const fetchData = async () => {
            try {
                const response = await fetch(`http://localhost:5001/api/real-data/quote/${symbol}`);
                const data = await response.json();

                if (data.marketData) {
                    setStats({
                        currentPrice: data.marketData.price,
                        highPrice: data.marketData.high,
                        lowPrice: data.marketData.low,
                        change: data.marketData.change,
                        changePercent: data.marketData.changePercent,
                        volume: data.marketData.volume,
                    });

                    // Generate chart data points
                    setChartData(prev => {
                        const newPoint = {
                            time: new Date().getTime(),
                            price: data.marketData.price,
                        };
                        const updated = [...prev, newPoint].slice(-100); // Keep last 100 points
                        return updated;
                    });
                }
                setLoading(false);
            } catch (err) {
                console.error('Error fetching data:', err);
                setLoading(false);
            }
        };

        fetchData();
        const interval = setInterval(fetchData, 5000); // Update every 5 seconds
        return () => clearInterval(interval);
    }, [symbol]);

    // Calculate min and max for scaling
    const minPrice = Math.min(...chartData.map(d => d.price), stats.currentPrice);
    const maxPrice = Math.max(...chartData.map(d => d.price), stats.currentPrice);
    const range = maxPrice - minPrice || 1;

    // Normalize prices for chart display
    const chartPoints = chartData.map((d, idx) => {
        const x = (idx / Math.max(chartData.length - 1, 1)) * 100;
        const y = 100 - ((d.price - minPrice) / range) * 100;
        return `${x},${y}`;
    }).join(' ');

    // Generate grid lines
    const gridLines = Array.from({ length: 5 }, (_, i) => {
        const y = (i * 100) / 4;
        const price = maxPrice - (i * range) / 4;
        return { y, price };
    });

    return (
        <div className="real-time-chart">
            <div className="chart-header">
                <h3>{symbol}</h3>
                <div className="chart-stats">
                    <div className="stat">
                        <span className="label">Price</span>
                        <span className={`value ${(stats.change ?? 0) >= 0 ? 'up' : 'down'}`}>
                            ${(stats.currentPrice ?? 0).toFixed(2)}
                        </span>
                    </div>
                    <div className="stat">
                        <span className="label">Change</span>
                        <span className={`value ${(stats.change ?? 0) >= 0 ? 'up' : 'down'}`}>
                            {(stats.change ?? 0) >= 0 ? '▲' : '▼'} {Math.abs(stats.changePercent ?? 0).toFixed(2)}%
                        </span>
                    </div>
                    <div className="stat">
                        <span className="label">High/Low</span>
                        <span className="value">${(stats.highPrice ?? 0).toFixed(2)} / ${(stats.lowPrice ?? 0).toFixed(2)}</span>
                    </div>
                    <div className="stat">
                        <span className="label">Volume</span>
                        <span className="value">{((stats.volume ?? 0) / 1000000).toFixed(2)}M</span>
                    </div>
                </div>
            </div>

            {loading ? (
                <div className="loading">Loading chart data...</div>
            ) : chartData.length === 0 ? (
                <div className="loading">No data available</div>
            ) : (
                <div className="chart-container">
                    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="chart-svg">
                        {/* Grid Lines */}
                        {gridLines.map((line, idx) => (
                            <g key={`grid-${idx}`}>
                                <line
                                    x1="0"
                                    y1={line.y}
                                    x2="100"
                                    y2={line.y}
                                    className="grid-line"
                                />
                                <text
                                    x="2"
                                    y={line.y - 0.5}
                                    className="grid-label"
                                >
                                    ${line.price.toFixed(0)}
                                </text>
                            </g>
                        ))}

                        {/* Price Line */}
                        {chartPoints && (
                            <polyline
                                points={chartPoints}
                                className={`price-line ${stats.change >= 0 ? 'up' : 'down'}`}
                            />
                        )}

                        {/* Current Price Dot */}
                        {chartData.length > 0 && (
                            <circle
                                cx={100}
                                cy={100 - ((stats.currentPrice - minPrice) / range) * 100}
                                r="1"
                                className={`price-dot ${stats.change >= 0 ? 'up' : 'down'}`}
                            />
                        )}

                        {/* Area Fill */}
                        {chartPoints && (
                            <polygon
                                points={`0,100 ${chartPoints} 100,100`}
                                className={`price-area ${stats.change >= 0 ? 'up' : 'down'}`}
                            />
                        )}
                    </svg>
                </div>
            )}

            {/* Time Range Buttons */}
            <div className="time-ranges">
                <button className="time-btn active">1D</button>
                <button className="time-btn">1W</button>
                <button className="time-btn">1M</button>
                <button className="time-btn">3M</button>
                <button className="time-btn">1Y</button>
            </div>
        </div>
    );
};

export default RealTimeChart;
