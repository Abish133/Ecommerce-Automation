/**
 * Floating Support Icon — shows in bottom-right corner of every page.
 * Displays unread badge count from waiting sessions.
 * Navigates to /support when clicked.
 */
import { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Headphones } from 'lucide-react';
import useAuthStore from '../store/authStore';
import api from '../api';

export default function SupportFloat() {
  const { token } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [waitingCount, setWaitingCount] = useState(0);
  const [pulse, setPulse] = useState(false);
  const wsRef = useRef(null);
  const prevCount = useRef(0);

  const loadCount = useCallback(async () => {
    try {
      const { data } = await api.get('/support/sessions');
      const count = data.filter(s => s.status === 'waiting').length;
      if (count > prevCount.current) {
        setPulse(true);
        setTimeout(() => setPulse(false), 2000);
      }
      prevCount.current = count;
      setWaitingCount(count);
    } catch {}
  }, []);

  useEffect(() => {
    if (!token) return;
    loadCount();

    // Connect WebSocket for real-time badge updates
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const host = import.meta.env.VITE_API_URL?.replace(/^https?:\/\//, '') || 'localhost:5000';
    const ws = new WebSocket(`${protocol}://${host}/ws/support?token=${token}`);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'new_session') {
          setWaitingCount(c => { const n = c + 1; prevCount.current = n; return n; });
          setPulse(true);
          setTimeout(() => setPulse(false), 2000);
        }
        if (data.type === 'session_accepted' || data.type === 'session_closed') {
          loadCount();
        }
        if (data.type === 'ping') {} // ignore
      } catch {}
    };

    ws.onclose = () => {};

    // Poll every 30s as fallback
    const interval = setInterval(loadCount, 30000);
    return () => { ws.close(); clearInterval(interval); };
  }, [token, loadCount]);

  // Don't show on support page itself
  if (location.pathname === '/support') return null;

  return (
    <button
      onClick={() => navigate('/support')}
      className={`fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full shadow-lg flex items-center justify-center transition-all duration-300 ${
        waitingCount > 0
          ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200'
          : 'bg-gray-700 hover:bg-gray-800'
      } ${pulse ? 'animate-bounce' : ''}`}
      title={waitingCount > 0 ? `${waitingCount} customer${waitingCount !== 1 ? 's' : ''} waiting for support` : 'Support Inbox'}
    >
      <Headphones size={22} className="text-white" />
      {waitingCount > 0 && (
        <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center shadow">
          {waitingCount > 9 ? '9+' : waitingCount}
        </span>
      )}
      {pulse && (
        <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-30" />
      )}
    </button>
  );
}
