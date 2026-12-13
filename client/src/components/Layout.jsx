import { useState, useEffect } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useApp } from '../context';
import api, { ago } from '../api';

function Bell() {
  const { unread, setUnread } = useApp();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const nav = useNavigate();

  useEffect(() => {
    if (open) api.get('/messages/notifications').then((r) => setItems(r.data.items));
  }, [open, unread]);

  const readAll = async () => {
    await api.patch('/messages/notifications/read-all');
    setUnread(0);
    setItems((xs) => xs.map((x) => ({ ...x, read: true })));
  };
  const go = async (n) => {
    if (!n.read) {
      await api.patch(`/messages/notifications/${n._id}/read`);
      setUnread((u) => Math.max(0, u - 1));
    }
    setOpen(false);
    if (n.link) nav(n.link);
  };

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="relative rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Notifications">
        <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 10-12 0v3.2c0 .5-.2 1-.6 1.4L4 17h5m6 0a3 3 0 11-6 0" /></svg>
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">{unread}</span>}
      </button>
      {open && (
        <div className="card absolute right-0 z-30 mt-2 w-80 p-0">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2 dark:border-slate-800">
            <span className="font-medium">Notifications</span>
            <button onClick={readAll} className="link text-xs">Mark all read</button>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {items.length === 0 && <p className="muted p-4">Nothing yet.</p>}
            {items.map((n) => (
              <button key={n._id} onClick={() => go(n)} className={`block w-full px-4 py-3 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800 ${n.read ? '' : 'bg-indigo-50/60 dark:bg-indigo-950/40'}`}>
                <p>{n.text}</p>
                <p className="muted text-xs">{ago(n.createdAt)}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const LINKS = {
  guest: [['/jobs', 'Find Jobs'], ['/companies', 'Companies']],
  seeker: [['/jobs', 'Find Jobs'], ['/dashboard', 'Dashboard'], ['/profile', 'Profile'], ['/resumes', 'Resumes'], ['/interviews', 'Interviews'], ['/messages', 'Messages'], ['/companies', 'Companies']],
  recruiter: [['/recruiter', 'Dashboard'], ['/recruiter/jobs/new', 'Post a Job'], ['/recruiter/candidates', 'Candidates'], ['/interviews', 'Interviews'], ['/messages', 'Messages'], ['/recruiter/company', 'Company']],
  admin: [['/admin', 'Admin'], ['/jobs', 'Jobs'], ['/companies', 'Companies']],
};

export default function Layout() {
  const { user, logout, dark, setDark } = useApp();
  const [menu, setMenu] = useState(false);
  const nav = useNavigate();
  const links = LINKS[user?.role || 'guest'];
  const linkCls = ({ isActive }) => `rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold text-indigo-600">
            <img src="/favicon.svg" alt="" className="h-7 w-7" /> HireHub
          </Link>
          <nav className="hidden flex-1 items-center gap-1 lg:flex">
            {links.map(([to, label]) => <NavLink key={to} to={to} end className={linkCls}>{label}</NavLink>)}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <button onClick={() => setDark(!dark)} className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Toggle theme" title="Toggle theme">
              {dark ? '☀️' : '🌙'}
            </button>
            {user ? (
              <>
                <Bell />
                <span className="hidden px-2 text-sm sm:inline">{user.name.split(' ')[0]}</span>
                <button onClick={() => { logout(); nav('/'); }} className="btn-outline btn-sm hidden sm:inline-flex">Log out</button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-outline btn-sm">Log in</Link>
                <Link to="/register" className="btn-primary btn-sm hidden sm:inline-flex">Sign up</Link>
              </>
            )}
            <button onClick={() => setMenu(!menu)} className="rounded-lg p-2 lg:hidden" aria-label="Menu">☰</button>
          </div>
        </div>
        {menu && (
          <nav className="flex flex-col gap-1 border-t border-slate-200 p-3 lg:hidden dark:border-slate-800" onClick={() => setMenu(false)}>
            {links.map(([to, label]) => <NavLink key={to} to={to} end className={linkCls}>{label}</NavLink>)}
            {user && <button onClick={() => { logout(); nav('/'); }} className="btn-outline mt-2">Log out</button>}
          </nav>
        )}
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 py-6 text-center text-sm text-slate-500 dark:border-slate-800">
        © {new Date().getFullYear()} HireHub · Connecting talent with opportunity
      </footer>
    </div>
  );
}
