import React, { useState } from 'react';

const OrderForm = ({ onPlaceOrder }) => {
    const [side, setSide] = useState('buy');
    const [type, setType] = useState('limit');
    const [price, setPrice] = useState('150.00');
    const [quantity, setQuantity] = useState('1');

    const handleSubmit = (e) => {
        e.preventDefault();
        onPlaceOrder({ side, type, price: parseFloat(price), quantity: parseFloat(quantity) });
    };

    return (
        <div className="p-3">
            <div className="card-title px-0 mb-3">Place Order</div>

            <div className="btn-group w-100 mb-4" role="group">
                <button
                    className={`btn btn-sm ${side === 'buy' ? 'btn-success' : 'btn-outline-secondary text-white'}`}
                    onClick={() => setSide('buy')}
                >Buy</button>
                <button
                    className={`btn btn-sm ${side === 'sell' ? 'btn-danger' : 'btn-outline-secondary text-white'}`}
                    onClick={() => setSide('sell')}
                >Sell</button>
            </div>

            <form onSubmit={handleSubmit}>
                <div className="mb-3">
                    <label className="form-label small text-secondary">Order Type</label>
                    <select className="form-select form-select-sm bg-dark text-white border-secondary" value={type} onChange={e => setType(e.target.value)}>
                        <option value="limit">Limit</option>
                        <option value="market">Market</option>
                    </select>
                </div>

                {type === 'limit' && (
                    <div className="mb-3">
                        <label className="form-label small text-secondary">Price</label>
                        <input
                            type="number"
                            className="form-control form-control-sm bg-dark text-white border-secondary"
                            value={price}
                            onChange={e => setPrice(e.target.value)}
                        />
                    </div>
                )}

                <div className="mb-3">
                    <label className="form-label small text-secondary">Quantity</label>
                    <input
                        type="number"
                        className="form-control form-control-sm bg-dark text-white border-secondary"
                        value={quantity}
                        onChange={e => setQuantity(e.target.value)}
                    />
                </div>

                <button
                    type="submit"
                    className={`btn btn-sm w-100 mt-3 ${side === 'buy' ? 'btn-success' : 'btn-danger'}`}
                >
                    {side.toUpperCase()} AAPL
                </button>
            </form>
        </div>
    );
};

export default OrderForm;
