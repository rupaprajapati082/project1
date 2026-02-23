import React from 'react';

const NewsFeed = ({ news = [] }) => {
    const items = Array.isArray(news) ? news : (news ? [news] : []);

    return (
        <div className="p-2 border-top border-secondary bg-white text-dark" style={{ maxHeight: '320px', overflowY: 'auto' }}>
            <div className="d-flex align-items-center mb-2">
                <span className="badge bg-warning text-dark me-2">NEWS</span>
                <strong>Market Updates</strong>
            </div>
            {items.length === 0 ? (
                <div className="text-secondary small">Waiting for market updates...</div>
            ) : (
                <ul className="list-unstyled small m-0">
                    {items.map((n, i) => (
                        <li key={i} className="mb-2">
                            <div className="d-flex justify-content-between">
                                <div><strong>{n.symbol || 'MKT'}</strong> - {n.title || n.msg || n.summary || ''}</div>
                                <div className="text-muted" style={{ fontSize: '11px' }}>{n.timestamp ? new Date(n.timestamp).toLocaleTimeString() : ''}</div>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};

export default NewsFeed;
