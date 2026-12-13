import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import api, { errMsg, ago } from '../api';
import { Spinner, Stat, Badge, Empty } from '../components/ui';
import { useApp } from '../context';

const axis = { fontSize: 12, fill: '#94a3b8' };

function Overview() {
  const [s, setS] = useState(null);
  useEffect(() => { api.get('/admin/stats').then((r) => setS(r.data)); }, []);
  if (!s) return <Spinner />;
  const t = s.totals;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-7">
        <Stat label="Job seekers" value={t.seekers} /><Stat label="Recruiters" value={t.recruiters} /><Stat label="Companies" value={t.companies} />
        <Stat label="Jobs" value={t.jobs} hint={`${t.activeJobs} active`} /><Stat label="Applications" value={t.applications} />
        <Stat label="Open reports" value={t.openReports} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card"><h3 className="mb-3 font-semibold">New sign-ups (14 days)</h3>
          <ResponsiveContainer width="100%" height={200}><BarChart data={s.signups}><XAxis dataKey="date" tick={axis} /><YAxis allowDecimals={false} tick={axis} width={30} /><Tooltip /><Bar dataKey="count" name="Sign-ups" fill="#6366f1" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer>
        </div>
        <div className="card"><h3 className="mb-3 font-semibold">Jobs by category</h3>
          <ResponsiveContainer width="100%" height={200}><BarChart data={s.byCategory} layout="vertical"><XAxis type="number" allowDecimals={false} tick={axis} /><YAxis type="category" dataKey="category" tick={axis} width={140} /><Tooltip /><Bar dataKey="count" name="Jobs" fill="#6366f1" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer>
        </div>
        <div className="card"><h3 className="mb-3 font-semibold">Recent sign-ups</h3>
          {s.recentUsers.map((u) => <p key={u._id} className="flex justify-between py-1 text-sm"><span>{u.name} <span className="chip">{u.role}</span></span><span className="muted">{ago(u.createdAt)}</span></p>)}
        </div>
        <div className="card"><h3 className="mb-3 font-semibold">Recent jobs</h3>
          {s.recentJobs.map((j) => <p key={j._id} className="flex justify-between py-1 text-sm"><Link to={`/jobs/${j._id}`} className="hover:text-indigo-600">{j.title} · {j.company?.name}</Link><span className="muted">{ago(j.createdAt)}</span></p>)}
        </div>
      </div>
    </div>
  );
}

function Users() {
  const { notify } = useApp();
  const [list, setList] = useState(null);
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const load = () => api.get('/admin/users', { params: { q, role } }).then((r) => setList(r.data));
  useEffect(() => { load(); }, [q, role]);

  const act = async (fn, msg) => {
    try { await fn(); notify(msg); load(); } catch (e) { notify(errMsg(e), 'error'); }
  };

  return (
    <div className="card overflow-x-auto">
      <div className="mb-4 flex flex-wrap gap-2">
        <input className="input max-w-xs" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input w-auto" value={role} onChange={(e) => setRole(e.target.value)}><option value="">All roles</option><option value="seeker">Job seekers</option><option value="recruiter">Recruiters</option><option value="admin">Admins</option></select>
      </div>
      {!list ? <Spinner /> : (
        <table className="table">
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Company</th><th>Joined</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {list.map((u) => (
              <tr key={u._id}>
                <td className="font-medium">{u.name}</td><td>{u.email}</td><td><span className="chip">{u.role}</span></td>
                <td>{u.company?.name || '—'}</td><td className="muted">{ago(u.createdAt)}</td>
                <td>{u.isActive ? <span className="text-emerald-600">Active</span> : <span className="text-rose-500">Suspended</span>}</td>
                <td className="whitespace-nowrap text-right">
                  <button onClick={() => act(() => api.patch(`/admin/users/${u._id}`, { isActive: !u.isActive }), u.isActive ? 'User suspended' : 'User reactivated')} className="btn-outline btn-sm mr-1">{u.isActive ? 'Suspend' : 'Activate'}</button>
                  <button onClick={() => confirm(`Delete ${u.name}?`) && act(() => api.delete(`/admin/users/${u._id}`), 'User deleted')} className="btn-sm btn text-rose-500">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function Jobs() {
  const { notify } = useApp();
  const [list, setList] = useState(null);
  const [q, setQ] = useState('');
  const load = () => api.get('/admin/jobs', { params: { q } }).then((r) => setList(r.data));
  useEffect(() => { load(); }, [q]);
  const act = async (fn, msg) => { try { await fn(); notify(msg); load(); } catch (e) { notify(errMsg(e), 'error'); } };

  return (
    <div className="card overflow-x-auto">
      <input className="input mb-4 max-w-xs" placeholder="Search job title" value={q} onChange={(e) => setQ(e.target.value)} />
      {!list ? <Spinner /> : (
        <table className="table">
          <thead><tr><th>Job</th><th>Company</th><th>Recruiter</th><th>Category</th><th>Status</th><th>Views</th><th></th></tr></thead>
          <tbody>
            {list.map((j) => (
              <tr key={j._id}>
                <td><Link to={`/jobs/${j._id}`} className="font-medium hover:text-indigo-600">{j.title}</Link></td>
                <td>{j.company?.name}</td><td>{j.recruiter?.name}</td><td>{j.category}</td><td><Badge status={j.status} /></td><td>{j.views}</td>
                <td className="whitespace-nowrap text-right">
                  {j.status === 'published'
                    ? <button onClick={() => act(() => api.patch(`/jobs/${j._id}/status`, { status: 'closed' }), 'Job closed')} className="btn-outline btn-sm mr-1">Close</button>
                    : <button onClick={() => act(() => api.patch(`/jobs/${j._id}/status`, { status: 'published' }), 'Job published')} className="btn-outline btn-sm mr-1">Publish</button>}
                  <button onClick={() => confirm('Delete this job?') && act(() => api.delete(`/jobs/${j._id}`), 'Job deleted')} className="btn-sm btn text-rose-500">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function Applications() {
  const [list, setList] = useState(null);
  const [status, setStatus] = useState('');
  useEffect(() => { api.get('/admin/applications', { params: { status: status || undefined } }).then((r) => setList(r.data)); }, [status]);
  return (
    <div className="card overflow-x-auto">
      <select className="input mb-4 w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="">All statuses</option>
        {['Applied', 'Under Review', 'Shortlisted', 'Interview', 'Selected', 'Rejected'].map((s) => <option key={s}>{s}</option>)}
      </select>
      {!list ? <Spinner /> : list.length === 0 ? <Empty title="No applications" /> : (
        <table className="table">
          <thead><tr><th>Candidate</th><th>Job</th><th>Match</th><th>Status</th><th>Applied</th></tr></thead>
          <tbody>{list.map((a) => <tr key={a._id}><td>{a.seeker?.name}<p className="muted text-xs">{a.seeker?.email}</p></td><td>{a.job?.title}</td><td>{a.matchScore ?? '—'}%</td><td><Badge status={a.status} /></td><td className="muted">{ago(a.createdAt)}</td></tr>)}</tbody>
        </table>
      )}
    </div>
  );
}

function Reports() {
  const { notify } = useApp();
  const [list, setList] = useState(null);
  const load = () => api.get('/admin/reports').then((r) => setList(r.data));
  useEffect(() => { load(); }, []);
  const act = async (id, body, msg) => { try { await api.patch(`/admin/reports/${id}`, body); notify(msg); load(); } catch (e) { notify(errMsg(e), 'error'); } };

  if (!list) return <Spinner />;
  if (list.length === 0) return <Empty title="No reports. All clear." />;
  return (
    <div className="space-y-3">
      {list.map((r) => (
        <div key={r._id} className="card flex flex-wrap items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm"><span className="chip capitalize">{r.targetType}</span> <span className="font-medium">{String(r.preview || '').slice(0, 80)}</span></p>
            <p className="mt-1 text-sm">“{r.reason}”</p>
            <p className="muted text-xs">by {r.reporter?.name} · {ago(r.createdAt)}</p>
          </div>
          <Badge status={r.status} />
          {r.status === 'open' && (
            <div className="flex gap-2">
              <button onClick={() => confirm('Remove the reported content?') && act(r._id, { status: 'resolved', removeContent: true }, 'Content removed')} className="btn-danger btn-sm">{r.targetType === 'user' ? 'Suspend user' : 'Remove'}</button>
              <button onClick={() => act(r._id, { status: 'dismissed' }, 'Report dismissed')} className="btn-outline btn-sm">Dismiss</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

const TABS = { Overview, Users, Jobs, Applications, Reports };

export default function Admin() {
  const [tab, setTab] = useState('Overview');
  const View = TABS[tab];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Admin dashboard</h1>
      <div className="flex flex-wrap gap-2">{Object.keys(TABS).map((t) => <button key={t} onClick={() => setTab(t)} className={tab === t ? 'btn-primary btn-sm' : 'btn-outline btn-sm'}>{t}</button>)}</div>
      <View />
    </div>
  );
}
