import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import api from './api';

const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [socket, setSocket] = useState(null);
  const [unread, setUnread] = useState(0);
  const [toast, setToast] = useState(null);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));

  const notify = useCallback((text, type = 'success') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    if (!localStorage.getItem('token')) return setLoading(false);
    api.get('/auth/me').then((r) => setUser(r.data.user)).catch(() => localStorage.removeItem('token')).finally(() => setLoading(false));
  }, []);

  // Live notifications while signed in.
  useEffect(() => {
    if (!user) return;
    api.get('/messages/notifications').then((r) => setUnread(r.data.unread)).catch(() => {});
    const s = io({ auth: { token: localStorage.getItem('token') } });
    s.on('notification', (n) => {
      setUnread((u) => u + 1);
      if (n.type !== 'message') notify(n.text, 'info');
    });
    setSocket(s);
    return () => s.disconnect();
  }, [user?._id, notify]);

  const login = (token, u) => {
    localStorage.setItem('token', token);
    setUser(u);
  };
  const logout = () => {
    api.post('/auth/logout').catch(() => {});
    localStorage.removeItem('token');
    setUser(null);
  };

  return (
    <AppContext.Provider value={{ user, setUser, loading, login, logout, socket, unread, setUnread, dark, setDark, notify }}>
      {children}
      {toast && (
        <div className={`fixed bottom-4 right-4 z-50 max-w-sm rounded-lg px-4 py-3 text-sm text-white shadow-lg ${toast.type === 'error' ? 'bg-rose-600' : toast.type === 'info' ? 'bg-slate-800' : 'bg-emerald-600'}`}>
          {toast.text}
        </div>
      )}
    </AppContext.Provider>
  );
}
