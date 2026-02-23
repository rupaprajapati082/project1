import React from 'react';

const RecentTrades = ({ trades = [] }) => {
    return (
        <div className="h-100 d-flex flex-column">
            <div className="card-title">Recent Trades</div>
            <div className="flex-grow-1 overflow-auto p-2">
                <table className="table table-sm table-dark table-borderless small m-0">
                    <thead>
                        <tr className="text-secondary">
                            <th>Price</th>
                            <th>Quantity</th>
                            <th>Time</th>
                        </tr>
                    </thead>
                    <tbody>
                        {Array.isArray(trades) && trades.map((trade, i) => (
                            <tr key={i}>
                                <td className={trade && trade.side === 'buy' ? 'market-buy' : 'market-sell'}>{trade && typeof trade.price === 'number' ? trade.price.toFixed(2) : '-'}</td>
                                <td>{trade && typeof trade.quantity === 'number' ? trade.quantity.toFixed(4) : '-'}</td>
                                <td className="text-secondary">{trade && trade.timestamp ? new Date(trade.timestamp).toLocaleTimeString() : '-'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default RecentTrades;
