import React from 'react';

const OrderBook = ({ bids = [], asks = [] }) => {
    const safeAsks = Array.isArray(asks) ? asks.slice().reverse() : [];
    const safeBids = Array.isArray(bids) ? bids : [];

    return (
        <div className="h-100 d-flex flex-column">
            <div className="card-title">Order Book</div>
            <div className="flex-grow-1 overflow-auto p-2">
                <div className="asks mb-4">
                    <small className="text-secondary d-flex justify-content-between px-2">
                        <span>Price</span>
                        <span>Quantity</span>
                    </small>
                    {safeAsks.map((ask, i) => (
                        <div key={i} className="d-flex justify-content-between px-2 py-1 market-sell" style={{ fontSize: '13px' }}>
                            <span>{ask && typeof ask.price === 'number' ? ask.price.toFixed(2) : '-'}</span>
                            <span>{ask && typeof ask.quantity === 'number' ? ask.quantity.toFixed(4) : '-'}</span>
                        </div>
                    ))}
                </div>

                <div className="price-ticker my-3 text-center border-top border-bottom py-2">
                    <h4 className="m-0">{safeBids[0] && typeof safeBids[0].price === 'number' ? safeBids[0].price.toFixed(2) : '—'}</h4>
                    <small className="text-secondary">{safeBids[0] && typeof safeBids[0].price === 'number' ? `$${safeBids[0].price.toFixed(2)}` : ''}</small>
                </div>

                <div className="bids">
                    {safeBids.map((bid, i) => (
                        <div key={i} className="d-flex justify-content-between px-2 py-1 market-buy" style={{ fontSize: '13px' }}>
                            <span>{bid && typeof bid.price === 'number' ? bid.price.toFixed(2) : '-'}</span>
                            <span>{bid && typeof bid.quantity === 'number' ? bid.quantity.toFixed(4) : '-'}</span>
                        </div>
                    ))}
                    <small className="text-secondary d-flex justify-content-between px-2 mt-1">
                        <span>Price</span>
                        <span>Quantity</span>
                    </small>
                </div>
            </div>
        </div>
    );
};

export default OrderBook;
