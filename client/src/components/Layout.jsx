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
      <button onClick={() => setOpen(!open)} className="relative border border-slate-200 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider hover:border-slate-900 dark:border-white/15 dark:hover:border-white" aria-label="Notifications">
        Alerts
        {unread > 0 && <span className="ml-1.5 bg-amber-400 px-1.5 text-[10px] font-bold text-stone-900">{unread}</span>}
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
  const linkCls = ({ isActive }) => `border-b-2 px-3 py-[22px] text-sm font-medium transition ${isActive ? 'border-indigo-600 text-slate-900 dark:text-white' : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'}`;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/80 backdrop-blur-md dark:border-white/10 dark:bg-slate-950/80">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold text-indigo-600">
            <span className="tracking-tight text-slate-900 dark:text-white">Shnoor <span className="text-indigo-600">Job Portal</span></span>
          </Link>
          <nav className="hidden flex-1 items-center gap-1 lg:flex">
            {links.map(([to, label]) => <NavLink key={to} to={to} end className={linkCls}>{label}</NavLink>)}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <button onClick={() => setDark(!dark)} className="border border-slate-200 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider hover:border-slate-900 dark:border-white/15 dark:hover:border-white" aria-label="Toggle theme" title="Toggle theme">
              {dark ? 'Light' : 'Dark'}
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
            <button onClick={() => setMenu(!menu)} className="border border-slate-200 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider lg:hidden dark:border-white/15" aria-label="Menu">Menu</button>
          </div>
        </div>
        {menu && (
          <nav className="flex flex-col gap-1 border-t border-slate-200 p-3 lg:hidden dark:border-white/10" onClick={() => setMenu(false)}>
            {links.map(([to, label]) => <NavLink key={to} to={to} end className={({ isActive }) => `px-3 py-2 text-sm font-medium ${isActive ? 'bg-indigo-50 text-indigo-700 dark:bg-white/10 dark:text-white' : ''}`}>{label}</NavLink>)}
            {user && <button onClick={() => { logout(); nav('/'); }} className="btn-outline mt-2">Log out</button>}
          </nav>
        )}
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
        <Outlet />
      </main>
      <footer className="mx-auto w-full max-w-7xl px-4 pb-4 text-right text-xs text-slate-400">Made by Vaisnodevi</footer>
    </div>
  );
}
