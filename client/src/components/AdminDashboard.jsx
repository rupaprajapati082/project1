import React, { useEffect, useState } from 'react';
import './AdminDashboard.css';

export default function AdminDashboard({ onBackHome }) {
  const [tab, setTab] = useState('overview');
  const [users, setUsers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [stats, setStats] = useState({ users: 0, deposits: 0, withdrawals: 0, activeTrades: 0, pnl: 0 });
  const [marketForm, setMarketForm] = useState({ symbol: '', price: '', volatility: '', liquidity: '' });

  const headers = { 'Content-Type': 'application/json', 'x-admin': 'true' };

  const loadUsers = async () => {
    try {
      const res = await fetch('http://localhost:5001/api/admin/users', { headers });
      const json = await res.json();
      setUsers(Array.isArray(json) ? json : []);
      setStats(s => ({ ...s, users: Array.isArray(json) ? json.length : 0 }));
    } catch {}
  };

  const loadMessages = async () => {
    try {
      const res = await fetch('http://localhost:5001/api/admin/messages', { headers });
      const json = await res.json();
      setMessages(Array.isArray(json) ? json : []);
    } catch {}
  };

  const saveUser = async (id, balance) => {
    await fetch(`http://localhost:5001/api/admin/users/${id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ balance: Number(balance) }),
    });
    await loadUsers();
  };

  const upsertMarket = async (e) => {
    e.preventDefault();
    await fetch('http://localhost:5001/api/admin/market/upsert', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        symbol: marketForm.symbol.trim().toUpperCase(),
        price: Number(marketForm.price),
        volatility: Number(marketForm.volatility),
        liquidity: Number(marketForm.liquidity),
      }),
    });
    setMarketForm({ symbol: '', price: '', volatility: '', liquidity: '' });
    alert('Market updated');
  };

  useEffect(() => {
    if (tab === 'users') loadUsers();
    if (tab === 'messages') loadMessages();
  }, [tab]);

  useEffect(() => { loadUsers(); loadMessages(); }, []);

  const SidebarLink = ({ id, icon, children }) => (
    <a className={`link ${tab===id?'active':''}`} onClick={() => setTab(id)}>
      <span>{icon}</span><span>{children}</span>
    </a>
  );

  return (
    <div className="admin-root">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="logo">⚡</div>
          <div className="text">Admin</div>
        </div>
        <nav className="admin-nav">
          <SidebarLink id="overview" icon="🏠">Dashboard</SidebarLink>
          <SidebarLink id="users" icon="👥">Users</SidebarLink>
          <SidebarLink id="messages" icon="💬">Messages</SidebarLink>
          <SidebarLink id="market" icon="🛠">Market</SidebarLink>
          <SidebarLink id="deposits" icon="💵">Deposits</SidebarLink>
          <SidebarLink id="withdrawals" icon="🏧">Withdrawals</SidebarLink>
          <SidebarLink id="trades" icon="📈">Trades</SidebarLink>
          <SidebarLink id="risk" icon="⚠️">Risk</SidebarLink>
          <SidebarLink id="reports" icon="📄">Reports</SidebarLink>
          <SidebarLink id="security" icon="🔐">Security</SidebarLink>
        </nav>
      </aside>

      <main className="admin-main">
        <header className="admin-header">
          <div className="ah-left">
            <input placeholder="Search…" />
            <span className="mini">Green Theme</span>
          </div>
          <div className="ah-right">
            <button className="btn-outline" onClick={onBackHome}>← Back</button>
          </div>
        </header>

        <div className="admin-content">
          {tab === 'overview' && (
            <>
              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="kpi-title">Total Users</div>
                  <div className="kpi-value">{stats.users}</div>
                  <div className="kpi-trend up">+2.1% this week</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-title">Total Deposits</div>
                  <div className="kpi-value">${(stats.deposits||0).toLocaleString()}</div>
                  <div className="kpi-trend up">+1.4%</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-title">Total Withdrawals</div>
                  <div className="kpi-value">${(stats.withdrawals||0).toLocaleString()}</div>
                  <div className="kpi-trend down">-0.8%</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-title">Active Trades</div>
                  <div className="kpi-value">{stats.activeTrades||0}</div>
                  <div className="kpi-trend up">+0.6%</div>
                </div>
              </div>

              <div className="grid-2">
                <div className="panel">
                  <div className="panel-title">Sales & Views</div>
                  <svg className="chart-svg" viewBox="0 0 600 220">
                    <rect x="0" y="0" width="600" height="220" fill="#0b0e11" />
                    {[...Array(7)].map((_,i)=>{
                      const x=50+i*70; const h1=40+Math.random()*120; const h2=40+Math.random()*120;
                      return (<g key={i}>
                        <rect x={x} y={200-h1} width="20" height={h1} fill="#00c076"/>
                        <rect x={x+25} y={200-h2} width="20" height={h2} fill="#2962ff"/>
                      </g>);
                    })}
                  </svg>
                  <div className="mini">Green = Sales • Blue = Views</div>
                </div>
                <div className="panel">
                  <div className="panel-title">Order Status</div>
                  <svg className="chart-svg" viewBox="0 0 220 220">
                    <circle cx="110" cy="110" r="80" fill="none" stroke="#2b3139" strokeWidth="18"/>
                    <circle cx="110" cy="110" r="80" fill="none" stroke="#00c076" strokeWidth="18" strokeDasharray="400" strokeDashoffset="120" strokeLinecap="round"/>
                    <text x="110" y="118" textAnchor="middle" fill="#eaecef" fontWeight="800" fontSize="22">68%</text>
                  </svg>
                  <div className="mini">Sales 68% • Product 24% • Income 8%</div>
                </div>
              </div>
            </>
          )}

          <div className="admin-tabs">
            <button className={`tab ${tab==='users'?'active':''}`} onClick={() => setTab('users')}>Users</button>
            <button className={`tab ${tab==='messages'?'active':''}`} onClick={() => setTab('messages')}>Messages</button>
            <button className={`tab ${tab==='market'?'active':''}`} onClick={() => setTab('market')}>Market</button>
          </div>

          <div className="admin-body">
            {tab === 'users' && (
              <section>
                <div className="panel-title" style={{marginBottom:8}}>Manage Users</div>
                <div className="table">
                  <div className="row header">
                    <div>Name</div><div>Email</div><div>Balance</div><div>Action</div>
                  </div>
                  {users.map(u => (
                    <div className="row" key={u._id}>
                      <div>{u.username || '—'}</div>
                      <div>{u.email}</div>
                      <div>${(u.balance || 0).toFixed(2)}</div>
                      <div>
                        <input type="number" step="0.01" placeholder="New balance"
                          onKeyDown={e => { if (e.key==='Enter') saveUser(u._id, e.currentTarget.value); }} />
                        <button onClick={() => {
                          const v = prompt('New balance', u.balance);
                          if (v!==null) saveUser(u._id, v);
                        }}>Update</button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {tab === 'messages' && (
              <section>
                <div className="panel-title" style={{marginBottom:8}}>User Messages</div>
                <div className="table">
                  <div className="row header">
                    <div>Name</div><div>Email</div><div>Message</div><div>Time</div>
                  </div>
                  {messages.map(m => (
                    <div className="row" key={m._id}>
                      <div>{m.name}</div>
                      <div>{m.email}</div>
                      <div>{m.message}</div>
                      <div>{new Date(m.createdAt).toLocaleString()}</div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {tab === 'market' && (
              <section>
                <div className="panel-title" style={{marginBottom:8}}>Market Settings</div>
                <form className="form" onSubmit={upsertMarket}>
                  <div className="grid">
                    <input placeholder="SYMBOL" value={marketForm.symbol} onChange={e=>setMarketForm({...marketForm, symbol:e.target.value})} required />
                    <input placeholder="Price" type="number" step="any" value={marketForm.price} onChange={e=>setMarketForm({...marketForm, price:e.target.value})} required />
                    <input placeholder="Volatility" type="number" step="any" value={marketForm.volatility} onChange={e=>setMarketForm({...marketForm, volatility:e.target.value})} />
                    <input placeholder="Liquidity" type="number" step="any" value={marketForm.liquidity} onChange={e=>setMarketForm({...marketForm, liquidity:e.target.value})} />
                    <button type="submit" className="btn-primary">Save</button>
                  </div>
                </form>
                <p className="hint">Tip: Updates the Market Simulator and pushes a live ticker to clients.</p>
              </section>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
