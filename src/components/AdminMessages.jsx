import React, { useEffect, useRef, useState } from 'react';
import { Search, Send, Inbox, ArrowLeft, Pin, Archive, RotateCcw, Phone, Mail, FileText, PanelRight, MessageSquare, LockKeyhole, Image, ChevronDown } from 'lucide-react';
import { checkedFetch } from '../lib/api';
import './AdminMessages.css';

const API = import.meta.env.VITE_API_BASE_URL || '/api';
const unread = order => (order.notifications || []).filter(n => n.type === 'CUSTOMER_REPLY' && !n.isRead);
const money = value => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(Number(value) || 0);
const stamp = value => {
    if (!value) return '';
    // Old records contain locale-formatted times. Preserve them instead of guessing a date.
    if (!/^\d{4}-\d{2}-\d{2}T/.test(value)) return value;
    return new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};
const newDraft = () => ({ text: '', clientId: crypto.randomUUID() });
const lastActivity = order => {
    const timestamp = order.notifications?.at(-1)?.timestamp;
    const value = /^\d{4}-\d{2}-\d{2}T/.test(timestamp || '') ? timestamp : order.updatedAt || order.createdAt;
    return new Date(value || 0).getTime() || 0;
};

export default function AdminMessages({ orders, setOrders, selectedId, onSelect, settings, user, onInvoice, onGalleryUpload }) {
    const [query, setQuery] = useState('');
    const [showUnmatched, setShowUnmatched] = useState(false);
    const [unmatched, setUnmatched] = useState(null);
    const [unmatchedError, setUnmatchedError] = useState('');
    useEffect(() => {
        if (!showUnmatched) return;
        const controller = new AbortController();
        setUnmatched(null);
        setUnmatchedError('');
        checkedFetch(API + '/admin/unmatched-replies', {
            signal: controller.signal,
            headers: { Authorization: 'Bearer ' + localStorage.getItem('rebooted_token') }
        }).then(response => response.json()).then(rows => {
            if (!controller.signal.aborted) setUnmatched(rows);
        }).catch(err => {
            if (!controller.signal.aborted) setUnmatchedError(err.message);
        });
        return () => controller.abort();
    }, [showUnmatched]);
    const [filter, setFilter] = useState('Open');
    const [tab, setTab] = useState('conversation');
    const [details, setDetails] = useState(false);
    const draftKey = `admin-message-drafts:${user?.username || 'staff'}`;
    const [drafts, setDrafts] = useState(() => { try { return JSON.parse(sessionStorage.getItem(draftKey)) || {}; } catch { return {}; } });
    useEffect(() => { sessionStorage.setItem(draftKey, JSON.stringify(drafts)); }, [drafts, draftKey]);
    const [notes, setNotes] = useState({});
    const [channels, setChannels] = useState(() => { try { return JSON.parse(sessionStorage.getItem(`${draftKey}:channels`)) || {}; } catch { return {}; } });
    useEffect(() => { sessionStorage.setItem(`${draftKey}:channels`, JSON.stringify(channels)); }, [channels, draftKey]);
    const [sending, setSending] = useState(null);
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState({});
    const [notices, setNotices] = useState({});
    const notice = notices[selectedId] || '';
    const setNotice = (text, id = selectedId) => setNotices(prev => ({ ...prev, [id]: text }));
    const [phone, setPhone] = useState('');
    const [showQuickReplies, setShowQuickReplies] = useState(false);
    const timeline = useRef(null);
    const composer = useRef(null);
    const sendLock = useRef(false);
    const order = orders.find(o => o.id === selectedId);
    const draft = drafts[selectedId] || { text: '', clientId: '' };
    const channel = channels[selectedId] || (settings.wasenderConfigured && order?.phone ? 'WHATSAPP' : 'PORTAL');
    const unreadKey = unread(order || {}).map(n => n._id || n.timestamp + n.text).join('|');
    const allUnread = orders.reduce((sum, o) => sum + unread(o).length, 0);
    const error = errors[selectedId || 'inbox'];
    const setError = (message, id = selectedId || 'inbox') => setErrors(prev => ({ ...prev, [id]: message }));
    const headers = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('rebooted_token')}` });
    const updateDraft = text => setDrafts(prev => ({ ...prev, [selectedId]: { text, clientId: crypto.randomUUID() } }));
    const updateLocal = updated => setOrders(prev => prev.map(o => {
        if (o.id !== updated.id) return o;
        const messages = new Map((o.notifications || []).map(n => [n._id || n.clientId || n.timestamp + n.text, n]));
        for (const n of updated.notifications || []) messages.set(n._id || n.clientId || n.timestamp + n.text, n);
        return { ...o, ...updated, notifications: [...messages.values()] };
    }));
    useEffect(() => { setPhone(order?.phone || ''); setTab('conversation'); setNotice(''); setShowQuickReplies(false); }, [selectedId]);
    useEffect(() => {
        if (!selectedId || !unreadKey) return;
        let active = true;
        checkedFetch(`${API}/orders/${encodeURIComponent(selectedId)}/mark-read`, { method: 'PATCH', headers: headers() })
            .then(r => r.json()).then(updated => {
                if (!active) return;
                const readIds = new Set((updated.notifications || []).filter(n => n.isRead).map(n => n._id || n.timestamp + n.text));
                setOrders(prev => prev.map(o => o.id === selectedId ? { ...o, notifications: (o.notifications || []).map(n => readIds.has(n._id || n.timestamp + n.text) ? { ...n, isRead: true } : n) } : o));
            }).catch(err => { if (active) setError(`Could not mark messages as read: ${err.message}`); });
        return () => { active = false; };
    }, [selectedId, unreadKey]);
    const nearBottom = useRef(true);
    useEffect(() => { nearBottom.current = true; if (timeline.current) timeline.current.scrollTop = timeline.current.scrollHeight; }, [selectedId, tab]);
    useEffect(() => { if (timeline.current && nearBottom.current) timeline.current.scrollTop = timeline.current.scrollHeight; }, [order?.notifications?.length]);

    const patch = async updates => {
        if (!order || saving) return;
        const id = order.id;
        setSaving(true); setError('');
        try { const res = await checkedFetch(`${API}/orders/${encodeURIComponent(id)}`, { method: 'PATCH', headers: headers(), body: JSON.stringify(updates) }); updateLocal(await res.json()); }
        catch (err) { setError(err.message, id); }
        finally { setSaving(false); }
    };
    const send = async event => {
        event?.preventDefault();
        if (!order || !canSend || !draft.text.trim() || sendLock.current) return;
        const id = order.id, outgoing = { ...draft, channel };
        sendLock.current = true; setSending(id); setError(''); setNotice('');
        try {
            const res = await checkedFetch(`${API}/orders/${encodeURIComponent(id)}/messages`, { method: 'POST', headers: headers(), body: JSON.stringify(outgoing) });
            updateLocal(await res.json());
            setDrafts(prev => prev[id]?.clientId === outgoing.clientId ? { ...prev, [id]: newDraft() } : prev);
            nearBottom.current = true;
            setNotice(channel === 'PORTAL' ? 'Saved to the customer portal.' : `Accepted by ${channel === 'SMS' ? 'SMS' : 'WhatsApp'} provider.`);
        } catch (err) { setError(err.message, id); }
        finally { sendLock.current = false; setSending(null); composer.current?.focus(); }
    };
    const addNote = async event => {
        event.preventDefault();
        const id = order.id, text = (notes[id] || '').trim();
        if (!text || saving) return;
        setSaving(true); setError('');
        try {
            const res = await checkedFetch(`${API}/orders/${encodeURIComponent(id)}/notes`, { method: 'POST', headers: headers(), body: JSON.stringify({ text, author: user?.displayName || 'Staff' }) });
            updateLocal(await res.json()); setNotes(prev => ({ ...prev, [id]: '' }));
        } catch (err) { setError(err.message, id); }
        finally { setSaving(false); }
    };
    const conversations = orders.filter(o => {
        if (filter === 'Archived' ? !o.hideFromChat : o.hideFromChat) return false;
        if (filter === 'Unread' && !unread(o).length) return false;
        if (filter === 'Waiting' && o.chatStatus !== 'Waiting Customer') return false;
        const term = query.trim().toLowerCase();
        return ['customer', 'phone', 'email', 'device', 'id', 'legacyIds', 'requestId'].some(key => String(o[key] || '').toLowerCase().includes(term));
    }).sort((a, b) => Number(!!b.isPinned) - Number(!!a.isPinned) || Number(unread(b).length > 0) - Number(unread(a).length > 0) || lastActivity(b) - lastActivity(a));
    const presets = [...(settings.smsPresets || []), ...(settings.whatsappTemplates || [])].filter((p, i, all) => all.findIndex(x => x.text === p.text) === i);
    const canSend = channel === 'PORTAL' ? !!order?.email : !!order?.phone && (channel === 'WHATSAPP' ? settings.wasenderConfigured : !!(settings.twilioSid && settings.twilioAuthToken && settings.twilioNumber));

    return <section className={`messages-workspace ${order ? 'has-conversation' : ''} ${details ? 'show-details' : ''}`} aria-label="Customer messages">
        <aside className="messages-list">
            <header><div><h2>Inbox <span>{allUnread || ''}</span></h2><p>Every repair. Every conversation.</p></div><Inbox size={21} /></header>
            <label className="messages-search"><Search size={16} /><input aria-label="Search conversations" placeholder="Search customers or repairs" value={query} onChange={e => setQuery(e.target.value)} /></label>
            <div className="messages-filters" aria-label="Conversation filters">{['Open', 'Unread', 'Waiting', 'Archived'].map(value => <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{value}</button>)}</div>
            <div className="messages-thread-list">
                <details onToggle={event => setShowUnmatched(event.currentTarget.open)}>
                    <summary>Unmatched WhatsApp replies</summary>
                    {unmatchedError ? <p role="alert">{unmatchedError}</p> : unmatched === null ? <p>Loading replies…</p> : unmatched.length === 0 ? <p>No unmatched replies.</p> : <>
                        <small>Latest 50 replies</small>
                        {unmatched.map(reply => <article key={reply._id}><strong>+{reply.phone}</strong> · <time>{stamp(reply.createdAt)}</time><p>{reply.text}</p></article>)}
                    </>}
                </details>
                {conversations.length === 0 && <div className="messages-empty-list"><Inbox size={26} /><strong>No {filter.toLowerCase()} conversations{query ? ' match your search' : ''}</strong><p>{filter === 'Unread' ? 'You’re all caught up.' : 'Try another filter or customer name.'}</p><button onClick={() => { setQuery(''); setFilter('Open'); }}>Show open conversations</button></div>}
                {conversations.map(item => <button className={`messages-thread ${selectedId === item.id ? 'selected' : ''}`} key={item.id} onClick={() => { onSelect(item.id); setDetails(false); }} aria-current={selectedId === item.id ? 'true' : undefined}>
                    <span className="messages-avatar">{(item.customer || '?').split(' ').map(p => p[0]).slice(0, 2).join('')}</span>
                    <span className="messages-thread-copy"><span className="messages-thread-name">{item.customer}{item.isPinned && <Pin size={12} />}</span><small>{item.device} · {item.id}</small><span className="messages-preview">{drafts[item.id]?.text ? `Draft: ${drafts[item.id].text}` : item.notifications?.at(-1)?.text || 'Start a conversation'}</span></span>
                    {unread(item).length > 0 && <b className="messages-unread" aria-label={`${unread(item).length} unread messages`}>{unread(item).length}</b>}
                </button>)}
            </div><footer>{conversations.length} conversation{conversations.length === 1 ? '' : 's'} · {allUnread} unread</footer>
        </aside>
        {!order ? <div className="messages-welcome"><span><MessageSquare size={34} /></span><h2>A better conversation starts here</h2><p>Choose a customer to see their messages, reply, and manage the repair in one place.</p><small>{allUnread ? `${allUnread} customer message${allUnread === 1 ? '' : 's'} waiting for your attention` : 'Use the inbox to start a conversation or find an existing repair.'}</small></div> : <>
            <main className="messages-conversation">
                <header className="messages-header"><button className="messages-mobile-back icon-button" aria-label="Back to inbox" onClick={() => onSelect(null)}><ArrowLeft size={20} /></button><div><h2>{order.customer}</h2><p>{order.device} <span>· {order.id}</span></p></div><div className="messages-header-actions"><button className={`icon-button ${order.isPinned ? 'is-pinned' : ''}`} aria-label={order.isPinned ? 'Unpin conversation' : 'Pin conversation'} disabled={saving} onClick={() => patch({ isPinned: !order.isPinned })}><Pin size={17} /></button><button className="icon-button" aria-label={order.hideFromChat ? 'Restore conversation' : 'Archive conversation'} disabled={saving} onClick={() => patch({ hideFromChat: !order.hideFromChat })}>{order.hideFromChat ? <RotateCcw size={17} /> : <Archive size={17} />}</button><button className="icon-button" aria-label="Toggle repair details" aria-expanded={details} onClick={() => setDetails(!details)}><PanelRight size={18} /></button></div></header>
                <div className="messages-tabs">{[['conversation', MessageSquare, 'Conversation'], ['notes', LockKeyhole, 'Staff notes'], ['photos', Image, 'Photos']].map(([id, Icon, label]) => <button key={id} onClick={() => setTab(id)} aria-pressed={tab === id}><Icon size={15} />{label}{id === 'notes' && order.internalNotes?.length ? ` (${order.internalNotes.length})` : ''}</button>)}</div>
                {error && <div className="messages-error" role="alert">{error}</div>}
                {order.hideFromChat && <div className="messages-info">This conversation is archived. Its message history is preserved.<button onClick={() => patch({ hideFromChat: false })}>Restore</button></div>}
                {tab === 'conversation' && <>
                    <div className="messages-timeline" ref={timeline} role="log" aria-label={`Conversation with ${order.customer}`} onScroll={e => { const el = e.currentTarget; nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 90; }}>
                        <div className="messages-thread-start">Conversation for repair {order.id}</div>
                        {!(order.notifications || []).length && <div className="messages-empty-list"><MessageSquare size={28} /><strong>No messages yet</strong><p>Send an update or use a quick reply below.</p></div>}
                        {(order.notifications || []).map((msg, i) => <article className={`message ${msg.type === 'CUSTOMER_REPLY' ? 'incoming' : 'outgoing'}`} key={msg._id || msg.clientId || i}><div className="message-bubble">{msg.text}</div><small>{msg.type === 'CUSTOMER_REPLY' ? order.customer : 'Team'} · {msg.type === 'CUSTOMER_REPLY' ? 'Customer reply' : msg.type === 'PORTAL' ? 'Customer portal' : msg.type} <time>{stamp(msg.timestamp)}</time></small></article>)}
                    </div>
                    <form className="messages-composer" onSubmit={send}>
                        <div className="messages-composer-toolbar"><label>Send via <select aria-label="Message channel" value={channel} onChange={e => { setChannels(prev => ({ ...prev, [selectedId]: e.target.value })); setError(''); }}><option value="PORTAL">Customer portal</option><option value="WHATSAPP">WhatsApp</option><option value="SMS">SMS</option></select></label><button type="button" onClick={() => setShowQuickReplies(!showQuickReplies)} aria-expanded={showQuickReplies}>Quick replies <ChevronDown size={14} /></button></div>
                        {showQuickReplies && <div className="messages-quick-replies">{(presets.length ? presets : [{ label: 'Repair update', text: `Hi ${order.customer.split(' ')[0]}, here’s an update on your ${order.device}: ` }, { label: 'Ready to collect', text: `Hi ${order.customer.split(' ')[0]}, your ${order.device} is ready for collection. Please let us know when you’d like to visit.` }, { label: 'Need more information', text: `Hi ${order.customer.split(' ')[0]}, could you provide a little more information about the issue with your ${order.device}?` }]).map((preset, i) => <button type="button" key={preset.id || i} onClick={() => { updateDraft(draft.text ? `${draft.text}\n${preset.text}` : preset.text); setShowQuickReplies(false); composer.current?.focus(); }}>{preset.label}</button>)}</div>}
                        <textarea ref={composer} aria-label={`Message to ${order.customer}`} placeholder={`Write a message to ${order.customer.split(' ')[0]}…`} value={draft.text} maxLength={4000} rows={3} onChange={e => updateDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
                        {!canSend && <p className="messages-channel-help">{channel === 'PORTAL' ? 'Add the customer’s portal email address in their repair details.' : !order.phone ? 'Add a phone number in repair details to use this channel.' : `${channel === 'SMS' ? 'SMS' : 'WhatsApp'} is not configured. Choose another channel or update Settings.`}</p>}
                        <div className="messages-send-row"><span>{draft.text.length}/4,000 <span>· Ctrl / ⌘ + Enter to send</span></span><button className="btn btn-primary" type="submit" disabled={!canSend || !draft.text.trim() || !!sending}><Send size={15} />{sending === order.id ? 'Sending…' : 'Send message'}</button></div>
                        <div className="messages-send-status" role="status">{notice || (channel === 'PORTAL' ? 'Portal messages appear when the customer signs in; no SMS is sent.' : `Sending to ${order.phone || 'no phone number'} via ${channel === 'SMS' ? 'SMS' : 'WhatsApp'}.`)}</div>
                    </form>
                </>}
                {tab === 'notes' && <div className="messages-notes"><p className="messages-info"><LockKeyhole size={15} />Private staff notes. Not sent to the customer.</p><div className="messages-note-list">{!(order.internalNotes || []).length && <p>No staff notes yet. Add repair findings or handover details below.</p>}{(order.internalNotes || []).map((note, i) => <article key={note._id || i}><p>{note.text}</p><small>{note.author} · {stamp(note.timestamp)}</small></article>)}</div><form onSubmit={addNote}><textarea aria-label="Private staff note" placeholder="Add repair findings or handover details…" rows={3} value={notes[selectedId] || ''} onChange={e => setNotes(prev => ({ ...prev, [selectedId]: e.target.value }))} /><button className="btn btn-primary" disabled={saving || !(notes[selectedId] || '').trim()}>Save staff note</button></form></div>}
                {tab === 'photos' && <div className="messages-photos"><h3>Repair photos</h3><p>Photos uploaded here are visible to the customer.</p><div>{[order.photo, ...(order.gallery || [])].filter(Boolean).map((src, i) => <a href={src} target="_blank" rel="noreferrer" key={i}><img src={src} alt={`Repair photo ${i + 1}`} /></a>)}</div>{onGalleryUpload && <label className="btn glass">Upload repair photos<input type="file" accept="image/*" multiple onChange={e => onGalleryUpload(e, order.id)} /></label>}</div>}
            </main>
            {details && <aside className="messages-details"><header><h3>Repair details</h3><button className="icon-button" aria-label="Close repair details" onClick={() => setDetails(false)}>×</button></header><span className="messages-repair-id">{order.id}</span><h3>{order.device}</h3><p>{order.issue || 'No issue description provided.'}</p><label>Repair status<select value={order.status} disabled={saving} onChange={e => patch({ status: e.target.value })}>{['In Queue','In Progress','Awaiting Parts','Awaiting Approval','Board Repair','Fixed','Awaiting Collection','Collected'].map(status => <option key={status}>{status}</option>)}</select></label><label>Conversation status<select value={order.chatStatus || 'Open'} disabled={saving} onChange={e => patch({ chatStatus: e.target.value })}>{['Open','Important','In Progress','Waiting Customer'].map(status => <option key={status}>{status}</option>)}</select></label><dl><dt>Customer price</dt><dd>{money(order.price)}</dd><dt>Parts cost</dt><dd>{money(order.cost)}</dd><dt>Technician</dt><dd>{order.technician || 'Not assigned'}</dd></dl><h4>Contact</h4>{order.email && <a href={`mailto:${order.email}`}><Mail size={14} />{order.email}</a>}<form onSubmit={e => { e.preventDefault(); patch({ phone: phone.trim() }); }}><label><Phone size={14} /> Phone number<input aria-label="Customer phone number" value={phone} onChange={e => setPhone(e.target.value)} type="tel" /></label><button className="btn glass" disabled={saving || phone === (order.phone || '')}>Save phone</button></form>{onInvoice && <button className="btn glass" onClick={() => onInvoice(order.id)}><FileText size={15} /> View invoice</button>}</aside>}
        </>}
    </section>;
}
