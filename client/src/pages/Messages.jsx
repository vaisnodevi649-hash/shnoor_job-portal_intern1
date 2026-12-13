import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errMsg, ago } from '../api';
import { Empty } from '../components/ui';
import { useApp } from '../context';

export default function Messages() {
  const { userId } = useParams();
  const { user, socket, notify } = useApp();
  const nav = useNavigate();
  const [convos, setConvos] = useState([]);
  const [thread, setThread] = useState(null);
  const [text, setText] = useState('');
  const bottom = useRef();

  const loadConvos = () => api.get('/messages/conversations').then((r) => setConvos(r.data));
  useEffect(() => { loadConvos(); }, []);

  useEffect(() => {
    if (!userId) return setThread(null);
    api.get(`/messages/${userId}`).then((r) => { setThread(r.data); loadConvos(); }).catch((e) => notify(errMsg(e), 'error'));
  }, [userId, notify]);

  // New messages arrive over the socket.
  useEffect(() => {
    if (!socket) return;
    const onMsg = (m) => {
      if (String(m.from) === userId) {
        setThread((t) => (t ? { ...t, messages: [...t.messages, m] } : t));
        api.get(`/messages/${userId}`); // marks as read
      }
      loadConvos();
    };
    socket.on('message', onMsg);
    return () => socket.off('message', onMsg);
  }, [socket, userId]);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }); }, [thread?.messages.length]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      const { data } = await api.post(`/messages/${userId}`, { text });
      setThread({ ...thread, messages: [...thread.messages, data] });
      setText('');
      loadConvos();
    } catch (err) {
      notify(errMsg(err), 'error');
    }
  };

  return (
    <div className="card grid h-[calc(100vh-11rem)] min-h-[420px] grid-cols-1 overflow-hidden p-0 md:grid-cols-[280px_1fr]">
      <div className={`overflow-y-auto border-r border-slate-200 dark:border-slate-800 ${userId ? 'hidden md:block' : ''}`}>
        <p className="border-b border-slate-200 p-4 font-semibold dark:border-slate-800">Messages</p>
        {convos.length === 0 && <p className="muted p-4">No conversations yet. Start one from a job page or an applicant's profile.</p>}
        {convos.map((c) => (
          <button key={c.user._id} onClick={() => nav(`/messages/${c.user._id}`)}
            className={`flex w-full items-center gap-3 border-b border-slate-100 p-3 text-left hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800 ${c.user._id === userId ? 'bg-indigo-50 dark:bg-indigo-950/40' : ''}`}>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-700">{c.user.name[0]}</div>
            <div className="min-w-0 flex-1">
              <div className="flex justify-between gap-2"><p className="truncate text-sm font-medium">{c.user.name}</p><span className="muted shrink-0 text-xs">{ago(c.last.createdAt)}</span></div>
              <p className="muted truncate text-xs">{String(c.last.from) === String(user._id) && 'You: '}{c.last.text}</p>
            </div>
            {c.unread > 0 && <span className="rounded-full bg-indigo-600 px-1.5 text-xs text-white">{c.unread}</span>}
          </button>
        ))}
      </div>
      <div className={`flex min-h-0 flex-col ${userId ? '' : 'hidden md:flex'}`}>
        {!thread ? <div className="m-auto p-6"><Empty title="Pick a conversation" /></div> : (
          <>
            <div className="flex items-center gap-3 border-b border-slate-200 p-4 dark:border-slate-800">
              <Link to="/messages" className="md:hidden">←</Link>
              <div>
                <p className="font-semibold">{thread.user.name}</p>
                <p className="muted text-xs capitalize">{thread.user.headline || thread.user.role}</p>
              </div>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              {thread.messages.length === 0 && <p className="muted text-center">Say hello 👋</p>}
              {thread.messages.map((m) => {
                const mine = String(m.from) === String(user._id);
                return (
                  <div key={m._id} className={`flex ${mine ? 'justify-end' : ''}`}>
                    <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${mine ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>
                      <p className="whitespace-pre-wrap">{m.text}</p>
                      <p className={`mt-0.5 text-[10px] ${mine ? 'text-indigo-200' : 'text-slate-400'}`}>{ago(m.createdAt)}</p>
                    </div>
                  </div>
                );
              })}
              <div ref={bottom} />
            </div>
            <form onSubmit={send} className="flex gap-2 border-t border-slate-200 p-3 dark:border-slate-800">
              <input className="input" placeholder="Write a message…" value={text} onChange={(e) => setText(e.target.value)} />
              <button className="btn-primary">Send</button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
