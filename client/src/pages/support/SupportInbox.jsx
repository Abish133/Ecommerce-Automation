import { useEffect, useRef, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import api from '../../api';
import useAuthStore from '../../store/authStore';
import {
  Headphones, MessageSquare, User, Clock, CheckCircle2, XCircle,
  Send, UserCheck, ArrowRightLeft, RefreshCw, Wifi, WifiOff,
  AlertCircle, ChevronRight, Phone, Tag,
} from 'lucide-react';

const STATUS_CONFIG = {
  waiting:  { label: 'Waiting',  color: 'bg-amber-100 text-amber-700',   dot: 'bg-amber-500'  },
  active:   { label: 'Active',   color: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-500' },
  closed:   { label: 'Closed',   color: 'bg-gray-100 text-gray-600',     dot: 'bg-gray-400'   },
};

function SessionCard({ session, isSelected, onClick }) {
  const lastMsg = session.messages?.[0];
  const cfg = STATUS_CONFIG[session.status] || STATUS_CONFIG.closed;
  return (
    <button onClick={onClick} className={`w-full text-left px-4 py-3 border-b border-gray-100 hover:bg-gray-50 transition-colors ${isSelected ? 'bg-emerald-50 border-l-2 border-l-emerald-500' : ''}`}>
      <div className="flex items-start gap-3">
        <div className="relative flex-shrink-0 mt-0.5">
          <div className="w-9 h-9 bg-gray-100 rounded-full flex items-center justify-center">
            <User size={16} className="text-gray-500" />
          </div>
          <span className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${cfg.dot}`} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-gray-900 truncate">{session.customer?.name || session.customer?.phone}</p>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${cfg.color}`}>{cfg.label}</span>
          </div>
          {session.customer?.phone && <p className="text-xs text-gray-400 mt-0.5">{session.customer.phone}</p>}
          {lastMsg && <p className="text-xs text-gray-500 mt-1 truncate">{lastMsg.senderType === 'customer' ? '' : 'You: '}{lastMsg.content}</p>}
          <div className="flex items-center gap-2 mt-1">
            <Clock size={10} className="text-gray-300" />
            <span className="text-xs text-gray-400">{new Date(session.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
            {session.staff && <span className="text-xs text-gray-400">· {session.staff.name}</span>}
          </div>
        </div>
      </div>
    </button>
  );
}

function ChatBubble({ msg, onImageClick }) {
  const isCustomer = msg.senderType === 'customer';
  const isBot = msg.senderType === 'bot';
  if (isBot) {
    return (
      <div className="flex justify-center my-2">
        <span className="text-xs bg-gray-100 text-gray-500 px-3 py-1 rounded-full">{msg.content}</span>
      </div>
    );
  }
  return (
    <div className={`flex ${isCustomer ? 'justify-start' : 'justify-end'} mb-2`}>
      <div className={`max-w-[75%] rounded-2xl px-3.5 py-2.5 text-sm ${isCustomer ? 'bg-white border border-gray-200 text-gray-800 rounded-tl-sm' : 'bg-emerald-600 text-white rounded-tr-sm'}`}>
        {!isCustomer && msg.staffName && <p className="text-xs text-emerald-200 mb-1 font-medium">{msg.staffName}</p>}
        {msg.msgType === 'image' ? (
          <img
            src={msg.content}
            alt="Attachment"
            className="rounded-lg max-w-full cursor-zoom-in hover:opacity-95 transition-opacity"
            onClick={() => onImageClick(msg.content)}
          />
        ) : msg.msgType === 'file' ? (
          <a href={msg.content} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 p-2 bg-black/5 rounded-lg hover:bg-black/10 transition-colors">
            <div className="w-8 h-8 rounded bg-white flex items-center justify-center text-gray-500">📄</div>
            <div className="min-w-0">
              <p className="text-xs font-medium truncate max-w-[150px]">View Attachment</p>
              <p className="text-[10px] opacity-70">Click to open</p>
            </div>
          </a>
        ) : (
          <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
        )}
        <p className={`text-xs mt-1 ${isCustomer ? 'text-gray-400' : 'text-emerald-200'}`}>
          {new Date(msg.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>
    </div>
  );
}

export default function SupportInbox() {
  const { token, user, business } = useAuthStore();
  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [wsStatus, setWsStatus] = useState('disconnected'); // connecting | connected | disconnected
  const [transferOpen, setTransferOpen] = useState(false);
  const [staffList, setStaffList] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [fullscreenImage, setFullscreenImage] = useState(null);
  const [uploading, setUploading] = useState(false);
  const wsRef = useRef(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const reconnectTimer = useRef(null);

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  useEffect(scrollToBottom, [messages]);

  // ── Load sessions ────────────────────────────────────────────────────────────
  const loadSessions = useCallback(async () => {
    try {
      const { data } = await api.get('/support/sessions', { params: { status: showHistory ? 'closed' : '' } });
      setSessions(data);
    } catch { toast.error('Failed to load sessions'); }
    finally { setLoading(false); }
  }, [showHistory]);

  useEffect(() => { loadSessions(); }, [loadSessions]);

  // ── WebSocket connection ─────────────────────────────────────────────────────
  const connectWS = useCallback(() => {
    if (!token) return;
    setWsStatus('connecting');
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const host = import.meta.env.VITE_API_URL?.replace(/^https?:\/\//, '') || 'localhost:5000';
    const wsUrl = `${protocol}://${host}/ws/support?token=${token}`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsStatus('connected');
      // Keep-alive ping every 25s
      const ping = setInterval(() => { if (ws.readyState === 1) ws.send(JSON.stringify({ type: 'ping' })); }, 25000);
      ws.onclose = () => { clearInterval(ping); setWsStatus('disconnected'); scheduleReconnect(); };
    };

    ws.onerror = () => setWsStatus('disconnected');

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        handleWSEvent(data);
      } catch {}
    };
  }, [token]);

  const scheduleReconnect = () => {
    clearTimeout(reconnectTimer.current);
    reconnectTimer.current = setTimeout(connectWS, 3000);
  };

  useEffect(() => {
    connectWS();
    return () => { wsRef.current?.close(); clearTimeout(reconnectTimer.current); };
  }, [connectWS]);

  const handleWSEvent = useCallback((data) => {
    switch (data.type) {
      case 'new_session':
        setSessions(prev => {
          if (prev.find(s => s.id === data.session.id)) return prev;
          toast(`New support request from ${data.session.customer?.name || data.session.customer?.phone}`, { icon: <Phone size={16} className="text-emerald-600" /> });
          return [data.session, ...prev];
        });
        break;
      case 'new_message':
        setSessions(prev => prev.map(s => s.id === data.sessionId ? { ...s, messages: [data.message] } : s));
        setSelectedSession(prev => {
          if (prev?.id === data.sessionId) {
            setMessages(msgs => {
              // Check for duplicates
              if (msgs.find(m => m.id === data.message.id)) return msgs;
              return [...msgs, data.message];
            });
          }
          return prev;
        });
        break;
      case 'session_accepted':
        setSessions(prev => prev.map(s => s.id === data.sessionId ? { ...s, status: 'active', staffId: data.staffId } : s));
        break;
      case 'session_closed':
        setSessions(prev => prev.map(s => s.id === data.sessionId ? { ...s, status: 'closed' } : s));
        setSelectedSession(prev => prev?.id === data.sessionId ? { ...prev, status: 'closed' } : prev);
        break;
      case 'session_transferred':
        setSessions(prev => prev.map(s => s.id === data.sessionId ? { ...s, staffId: data.toStaffId } : s));
        break;
      default: break;
    }
  }, []);

  const resolveMediaUrl = (content) => {
    if (!content) return '';
    if (content.startsWith('http://') || content.startsWith('https://')) return content;
    const base = import.meta.env.VITE_API_URL || '';
    return `${base}${content}`;
  };

  // ── Select session ───────────────────────────────────────────────────────────
  const selectSession = async (session) => {
    setSelectedSession(session);
    setMessages([]);
    try {
      const { data } = await api.get(`/support/sessions/${session.id}/messages`);
      setMessages(data);
    } catch { toast.error('Failed to load messages'); }
    inputRef.current?.focus();
  };

  // ── Accept session ───────────────────────────────────────────────────────────
  const acceptSession = async (sessionId) => {
    try {
      await api.post(`/support/sessions/${sessionId}/accept`);
      setSessions(prev => prev.map(s => s.id === sessionId ? { ...s, status: 'active', staffId: user.id, staff: { id: user.id, name: user.name } } : s));
      setSelectedSession(prev => prev?.id === sessionId ? { ...prev, status: 'active' } : prev);
      toast.success('Session accepted');
    } catch (e) {
      toast.error(e.error || 'Could not accept — session may be taken by another agent');
    }
  };

  // ── Send message ─────────────────────────────────────────────────────────────
  const sendMessage = async () => {
    if (!draft.trim() || !selectedSession) return;
    setSending(true);
    const content = draft.trim();
    setDraft('');
    try {
      const { data } = await api.post(`/support/sessions/${selectedSession.id}/message`, { content });
      setMessages(prev => [...prev, data]);
    } catch { toast.error('Failed to send message'); setDraft(content); }
    finally { setSending(false); inputRef.current?.focus(); }
  };

  const sendMedia = async (file, typeHint = 'image') => {
    if (!file || !selectedSession) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('type', typeHint);
      const { data } = await api.post(`/support/sessions/${selectedSession.id}/media`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setMessages(prev => [...prev, data]);
    } catch (e) {
      toast.error(e.error || 'Failed to send attachment');
    } finally {
      setUploading(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } };

  // ── Close session ────────────────────────────────────────────────────────────
  const closeSession = async () => {
    if (!selectedSession) return;
    try {
      await api.post(`/support/sessions/${selectedSession.id}/close`);
      toast.success('Session closed — customer notified via WhatsApp');
    } catch { toast.error('Failed to close session'); }
  };

  // ── Transfer session ─────────────────────────────────────────────────────────
  const openTransfer = async () => {
    try {
      const { data } = await api.get('/support/staff');
      setStaffList(data.filter(s => s.id !== user.id));
      setTransferOpen(true);
    } catch { toast.error('Failed to load staff list'); }
  };

  const transferSession = async (toStaffId) => {
    try {
      await api.post(`/support/sessions/${selectedSession.id}/transfer`, { toStaffId });
      setTransferOpen(false);
      toast.success('Session transferred');
    } catch { toast.error('Failed to transfer'); }
  };

  const currentSession = sessions.find(s => s.id === selectedSession?.id) || selectedSession;
  const isActive = currentSession?.status === 'active';
  const isMine = currentSession?.staffId === user?.id;
  const isWaiting = currentSession?.status === 'waiting';
  const isClosed = currentSession?.status === 'closed';

  const waitingCount = sessions.filter(s => s.status === 'waiting').length;
  const activeCount = sessions.filter(s => s.status === 'active').length;

  return (
    <div className="flex h-screen bg-white overflow-hidden">
      {/* ── Session list ──────────────────────────────────────────────────────── */}
      <div className="w-80 flex-shrink-0 border-r border-gray-100 flex flex-col bg-white">
        <div className="px-4 py-4 border-b border-gray-100">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Headphones size={18} className="text-emerald-600" />
              <h1 className="font-semibold text-gray-900">Support Inbox</h1>
            </div>
            <div className="flex items-center gap-2">
              {wsStatus === 'connected'
                ? <span title="Connected"><Wifi size={15} className="text-emerald-500" /></span>
                : <span title="Reconnecting..."><WifiOff size={15} className="text-amber-500" /></span>
              }
              <button onClick={loadSessions} className="btn-icon w-7 h-7"><RefreshCw size={14} /></button>
            </div>
          </div>
          <div className="mt-3 flex gap-1 bg-gray-100 p-1 rounded-xl">
            <button onClick={() => setShowHistory(false)} className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all ${!showHistory ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>Active</button>
            <button onClick={() => setShowHistory(true)} className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all ${showHistory ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>History</button>
          </div>
          <div className="flex gap-2 mt-3">
            {!showHistory ? (
              <>
                <div className="flex-1 bg-amber-50 border border-amber-100 rounded-xl p-2.5 text-center">
                  <p className="text-lg font-bold text-amber-700">{waitingCount}</p>
                  <p className="text-xs text-amber-600">Waiting</p>
                </div>
                <div className="flex-1 bg-emerald-50 border border-emerald-100 rounded-xl p-2.5 text-center">
                  <p className="text-lg font-bold text-emerald-700">{activeCount}</p>
                  <p className="text-xs text-emerald-600">Handling</p>
                </div>
              </>
            ) : (
              <div className="flex-1 bg-gray-50 border border-gray-100 rounded-xl p-2.5 text-center">
                <p className="text-lg font-bold text-gray-700">{sessions.length}</p>
                <p className="text-xs text-gray-500">Resolved Sessions</p>
              </div>
            )}
          </div>
        </div>
        {/* Session list */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex justify-center py-12"><div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>
          ) : sessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
              <MessageSquare size={32} className="text-gray-200 mb-3" />
              <p className="text-sm font-medium text-gray-500">No {showHistory ? 'history' : 'active sessions'}</p>
              <p className="text-xs text-gray-400 mt-1">{showHistory ? 'Resolved sessions will appear here' : 'Sessions appear here when customers reach out via WhatsApp'}</p>
            </div>
          ) : sessions.map(s => (
            <SessionCard key={s.id} session={s} isSelected={selectedSession?.id === s.id} onClick={() => selectSession(s)} />
          ))}
        </div>
      </div>

      {/* ── Chat panel ──────────────────────────────────────────────────────────── */}
      {!selectedSession ? (
        <div className="flex-1 flex flex-col items-center justify-center bg-slate-50 text-center px-8">
          <Headphones size={48} className="text-gray-200 mb-4" />
          <h2 className="text-lg font-semibold text-gray-500 mb-1">Select a session</h2>
          <p className="text-sm text-gray-400 max-w-xs">Choose a customer session from the list to start chatting. Messages sync in real-time via WhatsApp.</p>
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-w-0">
          {/* Chat header */}
          <div className="px-5 py-3.5 border-b border-gray-100 bg-white flex items-center gap-3">
            <div className="w-9 h-9 bg-gray-100 rounded-full flex items-center justify-center flex-shrink-0">
              <User size={18} className="text-gray-500" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-gray-900">{currentSession?.customer?.name || currentSession?.customer?.phone}</p>
              <div className="flex items-center gap-2 text-xs text-gray-400">
                {currentSession?.customer?.phone && <span className="flex items-center gap-1"><Phone size={10} />{currentSession.customer.phone}</span>}
                {currentSession?.customer?.tags?.length > 0 && currentSession.customer.tags.map(t => (
                  <span key={t} className="flex items-center gap-1"><Tag size={9} />{t}</span>
                ))}
              </div>
            </div>
            {/* Actions */}
            <div className="flex items-center gap-2 flex-shrink-0">
              {isWaiting && (
                <button onClick={() => acceptSession(currentSession.id)} className="btn-primary text-xs px-3 py-2 flex items-center gap-1.5">
                  <UserCheck size={14} /> Accept Session
                </button>
              )}
              {isActive && isMine && (
                <>
                  <button onClick={openTransfer} className="btn-secondary text-xs px-3 py-2 flex items-center gap-1.5">
                    <ArrowRightLeft size={13} /> Transfer
                  </button>
                  <button onClick={closeSession} className="btn-secondary text-xs px-3 py-2 flex items-center gap-1.5 text-red-600 border-red-200 hover:bg-red-50">
                    <CheckCircle2 size={13} /> Resolve
                  </button>
                </>
              )}
              {isClosed && (
                <span className="flex items-center gap-1 text-xs text-gray-400 bg-gray-100 px-3 py-1.5 rounded-xl">
                  <XCircle size={13} /> Closed
                </span>
              )}
            </div>
          </div>

          {/* Status bar */}
          {isWaiting && (
            <div className="bg-amber-50 border-b border-amber-100 px-5 py-2 flex items-center gap-2 text-xs text-amber-700">
              <AlertCircle size={13} />
              <span>This session is waiting for an agent to accept it.</span>
              <button onClick={() => acceptSession(currentSession.id)} className="ml-auto font-medium underline">Accept now</button>
            </div>
          )}
          {isActive && !isMine && (
            <div className="bg-blue-50 border-b border-blue-100 px-5 py-2 flex items-center gap-2 text-xs text-blue-700">
              <AlertCircle size={13} />
              <span>This session is handled by <strong>{currentSession?.staff?.name || 'another agent'}</strong>. You can observe but not send messages.</span>
            </div>
          )}
          {isClosed && (
            <div className="bg-gray-50 border-b border-gray-200 px-5 py-2 text-xs text-gray-500 flex items-center gap-2">
              <XCircle size={13} /> Session closed — customer was notified via WhatsApp.
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-5 py-4 bg-slate-50">
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center text-gray-400">
                <MessageSquare size={24} className="mb-2 text-gray-200" />
                <p className="text-sm">No messages yet</p>
                <p className="text-xs mt-1">{isWaiting ? 'Accept the session to start chatting' : 'Send a message to start the conversation'}</p>
              </div>
            ) : (
              messages.map(m => (
                <ChatBubble
                  key={m.id}
                  msg={{ ...m, content: m.msgType === 'image' || m.msgType === 'file' ? resolveMediaUrl(m.content) : m.content }}
                  onImageClick={setFullscreenImage}
                />
              ))
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          {(isActive && isMine) ? (
            <div className="px-4 py-3 border-t border-gray-100 bg-white">
              <div className="flex items-end gap-2.5 bg-gray-50 rounded-2xl border border-gray-200 px-3 py-2.5">
                <label className="flex-shrink-0 w-8 h-8 rounded-xl bg-white border border-gray-200 flex items-center justify-center text-gray-500 cursor-pointer hover:bg-gray-100 transition-colors">
                  📎
                  <input
                    type="file"
                    accept="image/*,video/*,application/pdf"
                    className="hidden"
                    onChange={e => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const isImage = file.type.startsWith('image/');
                      sendMedia(file, isImage ? 'image' : 'file');
                      e.target.value = '';
                    }}
                  />
                </label>
                <textarea
                  ref={inputRef}
                  value={draft}
                  onChange={e => setDraft(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type a message — sends via WhatsApp (Enter to send, Shift+Enter for new line)"
                  rows={1}
                  className="flex-1 bg-transparent text-sm resize-none outline-none placeholder:text-gray-400 max-h-28"
                  style={{ minHeight: 20 }}
                />
                <button onClick={sendMessage} disabled={!draft.trim() || sending}
                  className="w-8 h-8 bg-emerald-600 rounded-xl flex items-center justify-center text-white disabled:opacity-40 hover:bg-emerald-700 transition-colors flex-shrink-0">
                  {(sending || uploading)
                    ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    : <Send size={14} />}
                </button>
              </div>
              <p className="text-xs text-gray-400 mt-1.5 px-1">Messages are sent directly to the customer on WhatsApp</p>
            </div>
          ) : !isClosed && !isWaiting ? (
            <div className="px-4 py-3 border-t border-gray-100 bg-gray-50 text-xs text-gray-400 text-center">
              Read-only — session is assigned to {currentSession?.staff?.name || 'another agent'}
            </div>
          ) : null}
        </div>
      )}

      {/* ── Transfer modal ───────────────────────────────────────────────────── */}
      {transferOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setTransferOpen(false)} />
          <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-sm p-5">
            <h3 className="font-semibold text-gray-900 mb-1 flex items-center gap-2"><ArrowRightLeft size={16} /> Transfer Session</h3>
            <p className="text-sm text-gray-500 mb-4">Select an agent to transfer this session to</p>
            <div className="space-y-2">
              {staffList.length === 0
                ? <p className="text-sm text-gray-400 text-center py-4">No other staff members available</p>
                : staffList.map(s => (
                  <button key={s.id} onClick={() => transferSession(s.id)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border border-gray-100 hover:border-emerald-200 hover:bg-emerald-50 transition-all text-left">
                    <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center text-xs font-bold text-gray-600">{s.name[0]}</div>
                    <div><p className="text-sm font-medium text-gray-800">{s.name}</p><p className="text-xs text-gray-400 capitalize">{s.role}</p></div>
                    <ChevronRight size={14} className="ml-auto text-gray-400" />
                  </button>
                ))
              }
            </div>
            <button onClick={() => setTransferOpen(false)} className="btn-secondary w-full mt-3 text-sm">Cancel</button>
          </div>
        </div>
      )}

      {/* ── Fullscreen image modal ────────────────────────────────────────────── */}
      {fullscreenImage && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/95 p-4" onClick={() => setFullscreenImage(null)}>
          <button className="absolute top-6 right-6 text-white hover:text-gray-300 transition-colors">
            <XCircle size={32} />
          </button>
          <img src={fullscreenImage} alt="Fullscreen" className="max-w-full max-h-full object-contain shadow-2xl animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()} />
        </div>
      )}
    </div>
  );
}
