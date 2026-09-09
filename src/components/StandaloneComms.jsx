import React, { useState } from 'react';
import AdminMessages from './AdminMessages';
import './AdminDashboard.css';

export default function StandaloneComms({ orders, setOrders, businessSettings, user, onBack }) {
    const [selectedId, setSelectedId] = useState(null);
    return <div className="admin-workspace container" style={{ padding: '24px', minHeight: '100vh' }}>
        <header className="admin-topbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}><h1>Customer messages</h1><button className="btn glass" onClick={onBack}>Back to workspace</button></header>
        <AdminMessages orders={orders} setOrders={setOrders} settings={businessSettings} user={user} selectedId={selectedId} onSelect={setSelectedId} />
    </div>;
}
