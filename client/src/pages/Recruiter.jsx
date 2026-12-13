import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, CartesianGrid } from 'recharts';
import api, { errMsg, ago } from '../api';
import { Spinner, Stat, Badge, Empty } from '../components/ui';
import { useApp } from '../context';

const axis = { fontSize: 12, fill: '#94a3b8' };

export function RecruiterDashboard() {
  const { notify } = useApp();
  const [jobs, setJobs] = useState(null);
  const [stats, setStats] = useState(null);

  const load = () => {
    api.get('/jobs/mine').then((r) => setJobs(r.data));
    api.get('/admin/analytics').then((r) => setStats(r.data));
  };
  useEffect(load, []);

  const setStatus = async (id, status) => {
    try {
      await api.patch(`/jobs/${id}/status`, { status });
      notify(`Job ${status === 'published' ? 'published' : status === 'closed' ? 'closed' : 'moved to drafts'}`);
      load();
    } catch (e) {
      notify(errMsg(e), 'error');
    }
  };
  const remove = async (id) => {
    if (!confirm('Delete this job and all its applications?')) return;
    await api.delete(`/jobs/${id}`);
    notify('Job deleted');
    load();
  };

  if (!jobs || !stats) return <Spinner />;
  const t = stats.totals;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Recruiter dashboard</h1>
        <Link to="/recruiter/jobs/new" className="btn-primary">+ Post a job</Link>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="Active jobs" value={t.activeJobs} hint={`${t.jobs} total`} />
        <Stat label="Applications" value={t.applications} />
        <Stat label="Shortlisted" value={t.shortlisted} />
        <Stat label="Hired" value={t.hired} />
        <Stat label="Upcoming interviews" value={t.upcomingInterviews} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-4 font-semibold">Applications, last 14 days</h2>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={stats.timeline}>
              <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
              <XAxis dataKey="date" tick={axis} /><YAxis allowDecimals={false} tick={axis} width={30} />
              <Tooltip /><Line type="monotone" dataKey="count" name="Applications" stroke="#6366f1" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h2 className="mb-4 font-semibold">Hiring pipeline</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={stats.byStatus}>
              <XAxis dataKey="status" tick={axis} interval={0} /><YAxis allowDecimals={false} tick={axis} width={30} />
              <Tooltip /><Bar dataKey="count" name="Candidates" fill="#6366f1" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <h2 className="mb-3 font-semibold">Your job postings</h2>
        {jobs.length === 0 ? <Empty title="No jobs yet"><Link to="/recruiter/jobs/new" className="link">Post your first job</Link></Empty> : (
          <table className="table">
            <thead><tr><th>Job</th><th>Status</th><th>Views</th><th>Applicants</th><th>Shortlisted</th><th>Apply rate</th><th></th></tr></thead>
            <tbody>
              {jobs.map((j) => {
                const perf = stats.jobPerformance.find((p) => p.id === j._id) || {};
                return (
                  <tr key={j._id}>
                    <td><Link to={`/jobs/${j._id}`} className="font-medium hover:text-indigo-600">{j.title}</Link><p className="muted text-xs">{j.location} · {ago(j.createdAt)}</p></td>
                    <td><Badge status={j.status} /></td>
                    <td>{j.views}</td>
                    <td><Link to={`/recruiter/jobs/${j._id}/applicants`} className="link">{j.applications}</Link></td>
                    <td>{j.shortlisted}</td>
                    <td>{perf.conversion ?? 0}%</td>
                    <td className="whitespace-nowrap text-right">
                      <Link to={`/recruiter/jobs/${j._id}/applicants`} className="btn-outline btn-sm mr-1">Applicants</Link>
                      <Link to={`/recruiter/jobs/${j._id}/edit`} className="btn-outline btn-sm mr-1">Edit</Link>
                      {j.status === 'published'
                        ? <button onClick={() => setStatus(j._id, 'closed')} className="btn-outline btn-sm mr-1">Close</button>
                        : <button onClick={() => setStatus(j._id, 'published')} className="btn-outline btn-sm mr-1">Publish</button>}
                      <button onClick={() => remove(j._id)} className="btn-sm btn text-rose-500">Delete</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function CompanyEdit() {
  const { notify } = useApp();
  const [c, setC] = useState(null);
  useEffect(() => { api.get('/companies/mine').then((r) => setC(r.data || {})); }, []);
  if (!c) return <Spinner />;
  const set = (k) => (e) => setC({ ...c, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.put('/companies/mine', c);
      setC(data);
      notify('Company profile saved');
    } catch (err) {
      notify(errMsg(err), 'error');
    }
  };

  return (
    <form onSubmit={save} className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Company profile</h1>
        {c._id && <Link to={`/companies/${c._id}`} className="link text-sm">View public page →</Link>}
      </div>
      <div className="card grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="label">Company name</label><input required className="input" value={c.name || ''} onChange={set('name')} /></div>
        <div className="sm:col-span-2">
          <label className="label">Logo URL</label>
          <div className="flex items-center gap-3">
            {c.logo && <img src={c.logo} alt="" className="h-10 w-10 rounded-lg object-cover" />}
            <input className="input" placeholder="https://…/logo.png" value={c.logo || ''} onChange={set('logo')} />
          </div>
        </div>
        <div><label className="label">Industry</label><input className="input" value={c.industry || ''} onChange={set('industry')} /></div>
        <div><label className="label">Location</label><input className="input" value={c.location || ''} onChange={set('location')} /></div>
        <div><label className="label">Website</label><input className="input" value={c.website || ''} onChange={set('website')} /></div>
        <div>
          <label className="label">Company size</label>
          <select className="input" value={c.size || ''} onChange={set('size')}>
            <option value="">Select</option>
            {['1-10', '11-50', '51-200', '201-500', '501-1000', '1000+'].map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div><label className="label">Founded</label><input type="number" className="input" value={c.founded || ''} onChange={set('founded')} /></div>
        <div className="sm:col-span-2"><label className="label">About the company</label><textarea rows={5} className="input" value={c.description || ''} onChange={set('description')} /></div>
      </div>
      <button className="btn-primary">Save company</button>
    </form>
  );
}
