import React, { useState, useRef, useEffect } from 'react';
import { Send, ArrowLeft, Search, Paperclip, MoreVertical, CheckCircle2 } from 'lucide-react';

export default function StandaloneComms({ orders, setOrders, onUpdateOrder, onBack }) {
    const [selectedOrderId, setSelectedOrderId] = useState(null);
    const [messageInput, setMessageInput] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
    const containerRef = useRef(null);

    const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth <= 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const selectedOrder = orders.find(o => o.id === selectedOrderId);
    const hasUnread = (order) => (order.notifications || []).some(n => n.type === 'CUSTOMER_REPLY' && !n.isRead);

    useEffect(() => {
        if (selectedOrder && hasUnread(selectedOrder)) {
            fetch(`${API_BASE}/orders/${selectedOrder.id}/mark-read`, {
                method: 'PATCH',
                headers: { 'Authorization': `Bearer ${localStorage.getItem('rebooted_token')}` }
            }).then(() => {
                setOrders(prev => prev.map(o => o.id === selectedOrder.id ? {
                    ...o,
                    notifications: (o.notifications || []).map(n => n.type === 'CUSTOMER_REPLY' ? { ...n, isRead: true } : n)
                } : o));
            }).catch(err => console.error('Failed to mark read', err));
        }
    }, [selectedOrderId, selectedOrder, setOrders]);

    const handleSendMessage = async () => {
        if (!messageInput.trim() || !selectedOrder) return;
        const msgText = messageInput.trim();
        setMessageInput('');

        try {
            await fetch(`${API_BASE}/communications/whatsapp`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('rebooted_token')}`
                },
                body: JSON.stringify({
                    orderId: selectedOrder.id,
                    message: msgText
                })
            });
            const newNotif = {
                type: 'WHATSAPP',
                text: msgText,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                isRead: true
            };
            setOrders(prev => prev.map(o => o.id === selectedOrder.id ? { ...o, notifications: [...(o.notifications || []), newNotif] } : o));
        } catch (err) {
            console.error('Failed to send message:', err);
        }
    };

    const sortedOrders = orders
        .filter(o => !o.hideFromChat)
        .filter(o => o.customer.toLowerCase().includes(searchQuery.toLowerCase()) || o.id.includes(searchQuery.toUpperCase()))
        .sort((a, b) => {
            if (a.isPinned && !b.isPinned) return -1;
            if (!a.isPinned && b.isPinned) return 1;
            const aUnread = hasUnread(a);
            const bUnread = hasUnread(b);
            if (aUnread && !bUnread) return -1;
            if (!aUnread && bUnread) return 1;
            return 0;
        });

    const showSidebar = !isMobile || !selectedOrderId;
    const showChat = !isMobile || selectedOrderId;

    return (
        <div 
            ref={containerRef}
            style={{
                height: '100vh',
                width: '100vw',
                background: 'radial-gradient(circle at 50% 0%, #1e1b4b 0%, #000000 100%)',
                color: 'white',
                display: 'flex',
                overflow: 'hidden',
                fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'
            }}
        >
            {/* Sidebar */}
            {showSidebar && (
                <div style={{
                    width: isMobile ? '100%' : '380px',
                    borderRight: '1px solid rgba(255, 255, 255, 0.1)',
                    display: 'flex',
                    flexDirection: 'column',
                    background: 'rgba(0, 0, 0, 0.2)',
                    backdropFilter: 'blur(20px)'
                }}>
                    <div style={{ padding: '2rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <button onClick={onBack} style={{ background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.7)', cursor: 'pointer', padding: 0 }}>
                                    <ArrowLeft size={24} />
                                </button>
                                <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: '600', letterSpacing: '-0.03em' }}>Inbox</h1>
                            </div>
                        </div>

                        <div style={{ position: 'relative' }}>
                            <Search size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.4)' }} />
                            <input 
                                type="text" 
                                placeholder="Search conversations..." 
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                style={{
                                    width: '100%',
                                    padding: '0.75rem 1rem 0.75rem 2.5rem',
                                    borderRadius: '12px',
                                    border: '1px solid rgba(255,255,255,0.1)',
                                    background: 'rgba(255,255,255,0.05)',
                                    color: 'white',
                                    fontSize: '0.9rem',
                                    outline: 'none',
                                    boxSizing: 'border-box'
                                }}
                            />
                        </div>
                    </div>

                    <div style={{ flex: 1, overflowY: 'auto', padding: '0 1rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {sortedOrders.map(order => {
                            const isSelected = selectedOrderId === order.id;
                            const unread = hasUnread(order);
                            const lastMsg = order.notifications && order.notifications.length > 0 ? order.notifications[order.notifications.length - 1] : null;

                            return (
                                <div 
                                    key={order.id}
                                    onClick={() => setSelectedOrderId(order.id)}
                                    style={{
                                        padding: '1rem',
                                        borderRadius: '16px',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s',
                                        background: isSelected ? 'rgba(255,255,255,0.1)' : 'transparent',
                                        border: isSelected ? '1px solid rgba(255,255,255,0.2)' : '1px solid transparent',
                                        display: 'flex',
                                        gap: '1rem',
                                        alignItems: 'center'
                                    }}
                                >
                                    <div style={{ 
                                        width: '48px', 
                                        height: '48px', 
                                        borderRadius: '50%', 
                                        background: order.chatColor && order.chatColor !== '#ffffff' ? order.chatColor : 'linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontSize: '1.2rem',
                                        fontWeight: '600',
                                        position: 'relative',
                                        flexShrink: 0
                                    }}>
                                        {order.customer.charAt(0)}
                                        {unread && <div style={{ position: 'absolute', top: 0, right: 0, width: '12px', height: '12px', background: '#ef4444', borderRadius: '50%', border: '2px solid #1e1b4b' }} />}
                                    </div>
                                    <div style={{ flex: 1, overflow: 'hidden' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
                                            <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: unread ? '600' : '500', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                {order.isPinned && <span style={{ marginRight: '4px' }}>📌</span>}
                                                {order.customer}
                                            </h3>
                                            {lastMsg && <span style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', flexShrink: 0, marginLeft: '8px' }}>{lastMsg.timestamp}</span>}
                                        </div>
                                        <p style={{ margin: 0, fontSize: '0.85rem', color: unread ? 'white' : 'rgba(255,255,255,0.5)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                            {lastMsg ? lastMsg.text : 'No messages'}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Main Chat Area */}
            {showChat && selectedOrder ? (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative', width: isMobile ? '100%' : 'auto' }}>
                    {/* Header */}
                    <div style={{
                        padding: '1.5rem 2rem',
                        borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        background: 'rgba(0,0,0,0.2)',
                        backdropFilter: 'blur(20px)',
                        zIndex: 10
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                            {isMobile && (
                                <button onClick={() => setSelectedOrderId(null)} style={{ background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.7)', cursor: 'pointer', padding: 0 }}>
                                    <ArrowLeft size={24} />
                                </button>
                            )}
                            <div style={{ 
                                width: '48px', 
                                height: '48px', 
                                borderRadius: '50%', 
                                background: selectedOrder.chatColor && selectedOrder.chatColor !== '#ffffff' ? selectedOrder.chatColor : 'linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '1.2rem',
                                fontWeight: '600'
                            }}>
                                {selectedOrder.customer.charAt(0)}
                            </div>
                            <div>
                                <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '600' }}>{selectedOrder.customer}</h2>
                                <span style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.5)' }}>#{selectedOrder.id} • {selectedOrder.device}</span>
                            </div>
                        </div>
                        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                            {!isMobile && (
                                <select 
                                    value={selectedOrder.chatStatus || 'Open'}
                                    onChange={(e) => onUpdateOrder(selectedOrder.id, { chatStatus: e.target.value })}
                                    style={{
                                        background: 'rgba(255,255,255,0.1)',
                                        border: '1px solid rgba(255,255,255,0.2)',
                                        color: 'white',
                                        padding: '0.5rem 1rem',
                                        borderRadius: '20px',
                                        fontSize: '0.85rem',
                                        outline: 'none'
                                    }}
                                >
                                    <option style={{ color: 'black' }} value="Open">Open</option>
                                    <option style={{ color: 'black' }} value="Important">Important</option>
                                    <option style={{ color: 'black' }} value="In Progress">In Progress</option>
                                    <option style={{ color: 'black' }} value="Waiting Customer">Waiting Customer</option>
                                </select>
                            )}
                            <button onClick={() => onUpdateOrder(selectedOrder.id, { isPinned: !selectedOrder.isPinned })} style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.2rem', opacity: selectedOrder.isPinned ? 1 : 0.5 }}>
                                📌
                            </button>
                            <MoreVertical size={20} color="rgba(255,255,255,0.5)" style={{ cursor: 'pointer' }} />
                        </div>
                    </div>

                    {/* Messages */}
                    <div style={{ flex: 1, overflowY: 'auto', padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                        {(selectedOrder.notifications || []).map((msg, i) => {
                            const isStaff = msg.type !== 'CUSTOMER_REPLY';
                            return (
                                <div key={i} style={{
                                    alignSelf: isStaff ? 'flex-end' : 'flex-start',
                                    maxWidth: isMobile ? '85%' : '65%',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: isStaff ? 'flex-end' : 'flex-start'
                                }}>
                                    <div style={{
                                        padding: '14px 20px',
                                        borderRadius: '24px',
                                        fontSize: '0.95rem',
                                        lineHeight: '1.5',
                                        letterSpacing: '-0.01em',
                                        backdropFilter: 'blur(20px) saturate(180%)',
                                        WebkitBackdropFilter: 'blur(20px) saturate(180%)',
                                        background: isStaff ? 'linear-gradient(135deg, rgba(59,130,246,0.85) 0%, rgba(139,92,246,0.85) 100%)' : 'rgba(255,255,255,0.15)',
                                        border: '1px solid rgba(255,255,255,0.25)',
                                        color: 'white',
                                        boxShadow: isStaff ? '0 8px 32px rgba(59, 130, 246, 0.3), inset 0 1px 1px rgba(255,255,255,0.4)' : '0 8px 32px rgba(0, 0, 0, 0.1), inset 0 1px 1px rgba(255,255,255,0.4)',
                                        wordBreak: 'break-word',
                                        whiteSpace: 'pre-wrap',
                                        position: 'relative',
                                        zIndex: 1
                                    }}>
                                        {msg.text}
                                    </div>
                                    <div style={{ 
                                        fontSize: '0.7rem', 
                                        marginTop: '8px', 
                                        opacity: 0.5,
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        padding: '0 8px'
                                    }}>
                                        {msg.timestamp}
                                        {isStaff && <CheckCircle2 size={12} />}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Input */}
                    <div style={{ padding: '1.5rem', background: 'rgba(0,0,0,0.3)', backdropFilter: 'blur(20px)', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            background: 'rgba(255,255,255,0.05)',
                            borderRadius: '30px',
                            padding: '0.5rem 1rem',
                            border: '1px solid rgba(255,255,255,0.1)',
                            gap: '1rem'
                        }}>
                            <Paperclip size={20} color="rgba(255,255,255,0.4)" style={{ cursor: 'pointer' }} />
                            <input 
                                type="text"
                                value={messageInput}
                                onChange={e => setMessageInput(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && handleSendMessage()}
                                placeholder="Type a message..."
                                style={{
                                    flex: 1,
                                    background: 'transparent',
                                    border: 'none',
                                    color: 'white',
                                    fontSize: '0.95rem',
                                    outline: 'none'
                                }}
                            />
                            <button 
                                onClick={handleSendMessage}
                                style={{
                                    background: 'linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)',
                                    border: 'none',
                                    width: '36px',
                                    height: '36px',
                                    borderRadius: '50%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer',
                                    color: 'white',
                                    opacity: messageInput.trim() ? 1 : 0.5,
                                    flexShrink: 0
                                }}
                            >
                                <Send size={16} />
                            </button>
                        </div>
                    </div>
                </div>
            ) : null}

            {/* Empty State (Desktop only) */}
            {showChat && !selectedOrder && !isMobile && (
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '1rem', opacity: 0.5 }}>
                    <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Search size={32} color="white" />
                    </div>
                    <p style={{ fontSize: '1.1rem', letterSpacing: '-0.02em' }}>Select a conversation to start messaging</p>
                </div>
            )}
        </div>
    );
}
