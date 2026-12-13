import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg, ago } from '../api';
import { Spinner, Logo, Stars, JobCard, Empty } from '../components/ui';
import { useApp } from '../context';
import { ReportButton } from './JobDetail';

export function Companies() {
  const [list, setList] = useState(null);
  const [q, setQ] = useState('');
  useEffect(() => { api.get('/companies', { params: { q } }).then((r) => setList(r.data)); }, [q]);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Companies</h1>
        <input className="input max-w-xs" placeholder="Search companies" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {!list ? <Spinner /> : list.length === 0 ? <Empty title="No companies found" /> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((c) => (
            <Link key={c._id} to={`/companies/${c._id}`} className="card flex gap-4 transition hover:border-indigo-400">
              <Logo src={c.logo} name={c.name} />
              <div className="min-w-0">
                <p className="font-semibold">{c.name}</p>
                <p className="muted">{c.industry || 'Company'} · {c.location || '—'}</p>
                <div className="mt-1 flex items-center gap-2 text-sm">
                  {c.rating ? <><Stars value={c.rating} /> <span>{c.rating}</span></> : <span className="muted">No reviews yet</span>}
                </div>
                <p className="mt-1 text-sm font-medium text-indigo-600">{c.openJobs} open job{c.openJobs === 1 ? '' : 's'}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function CompanyDetail() {
  const { id } = useParams();
  const { user, notify } = useApp();
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ rating: 0, title: '', comment: '', interviewExperience: '' });

  const load = () => api.get(`/companies/${id}`).then((r) => setData(r.data));
  useEffect(() => { load(); }, [id]);
  if (!data) return <Spinner />;
  const { company: c, jobs, reviews } = data;

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/companies/${id}/reviews`, form);
      notify('Thanks for your review!');
      setForm({ rating: 0, title: '', comment: '', interviewExperience: '' });
      load();
    } catch (err) {
      notify(errMsg(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-center gap-5">
        <Logo src={c.logo} name={c.name} size="h-20 w-20" />
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{c.name}</h1>
          <p className="muted">{[c.industry, c.location, c.size && `${c.size} employees`, c.founded && `Founded ${c.founded}`].filter(Boolean).join(' · ')}</p>
          <div className="mt-1 flex items-center gap-2">
            {data.rating ? <><Stars value={data.rating} /><span className="text-sm">{data.rating} ({data.reviewCount} reviews)</span></> : <span className="muted">No reviews yet</span>}
          </div>
          {c.website && <a href={c.website} target="_blank" rel="noreferrer" className="link text-sm">{c.website}</a>}
        </div>
        <ReportButton type="company" id={c._id} />
      </div>
      {c.description && <div className="card"><h2 className="mb-2 font-semibold">About</h2><p className="text-sm leading-relaxed">{c.description}</p></div>}

      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-3 text-lg font-semibold">Open jobs ({jobs.length})</h2>
          {jobs.length === 0 ? <Empty title="No open jobs right now" /> : <div className="space-y-3">{jobs.map((j) => <JobCard key={j._id} job={{ ...j, company: c }} />)}</div>}
        </div>
        <div>
          <h2 className="mb-3 text-lg font-semibold">Reviews</h2>
          {user?.role === 'seeker' && (
            <form onSubmit={submit} className="card mb-4 space-y-3">
              <p className="font-medium">Share your experience</p>
              <Stars value={form.rating} onChange={(rating) => setForm({ ...form, rating })} />
              <input className="input" placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <textarea className="input" rows={3} placeholder="How was the company or the hiring process?" value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} />
              <select className="input" value={form.interviewExperience} onChange={(e) => setForm({ ...form, interviewExperience: e.target.value })}>
                <option value="">Interview experience (optional)</option>
                <option>Positive</option><option>Neutral</option><option>Negative</option>
              </select>
              <button disabled={!form.rating} className="btn-primary">Post review</button>
            </form>
          )}
          {reviews.length === 0 ? <Empty title="No reviews yet" /> : (
            <div className="space-y-3">
              {reviews.map((r) => (
                <div key={r._id} className="card">
                  <div className="flex items-center justify-between">
                    <Stars value={r.rating} />
                    <span className="muted text-xs">{ago(r.createdAt)}</span>
                  </div>
                  {r.title && <p className="mt-1 font-medium">{r.title}</p>}
                  <p className="mt-1 text-sm">{r.comment}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="muted text-xs">{r.user?.name || 'Former user'}{r.interviewExperience && ` · ${r.interviewExperience} interview`}</span>
                    <ReportButton type="review" id={r._id} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
