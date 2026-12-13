import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../api';
import { JobCard, Spinner, Empty } from '../components/ui';
import { useApp } from '../context';

const CATEGORIES = ['Software Development', 'Marketing', 'Finance', 'HR', 'Design', 'Data Science'];
const TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship'];
const MODES = ['Remote', 'Onsite', 'Hybrid'];

function CheckGroup({ title, options, value, onChange }) {
  const selected = value ? value.split(',') : [];
  const toggle = (o) => onChange((selected.includes(o) ? selected.filter((x) => x !== o) : [...selected, o]).join(','));
  return (
    <div>
      <p className="label">{title}</p>
      <div className="space-y-1">
        {options.map((o) => (
          <label key={o} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={selected.includes(o)} onChange={() => toggle(o)} className="accent-indigo-600" /> {o}
          </label>
        ))}
      </div>
    </div>
  );
}

export default function Jobs() {
  const { user, setUser, notify } = useApp();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [q, setQ] = useState(params.get('q') || '');
  const get = (k) => params.get(k) || '';

  const update = (k, v) => {
    const next = new URLSearchParams(params);
    v ? next.set(k, v) : next.delete(k);
    if (k !== 'page') next.delete('page');
    setParams(next);
  };

  useEffect(() => {
    setData(null);
    api.get('/jobs', { params: Object.fromEntries(params) }).then((r) => setData(r.data)).catch((e) => notify(errMsg(e), 'error'));
  }, [params, notify]);

  const saved = new Set((user?.savedJobs || []).map(String));
  const toggleSave = async (id) => {
    try {
      const { data: r } = await api.post(`/users/me/saved/${id}`);
      setUser({ ...user, savedJobs: r.savedJobs });
      notify(r.saved ? 'Job saved' : 'Removed from saved jobs');
    } catch (e) {
      notify(errMsg(e), 'error');
    }
  };

  const filters = (
    <div className="space-y-5">
      <div><label className="label">Location</label><input className="input" defaultValue={get('location')} placeholder="City" onBlur={(e) => update('location', e.target.value)} /></div>
      <div><label className="label">Company</label><input className="input" defaultValue={get('company')} placeholder="Company name" onBlur={(e) => update('company', e.target.value)} /></div>
      <div><label className="label">Skills</label><input className="input" defaultValue={get('skills')} placeholder="react, sql" onBlur={(e) => update('skills', e.target.value)} /></div>
      <CheckGroup title="Category" options={CATEGORIES} value={get('category')} onChange={(v) => update('category', v)} />
      <CheckGroup title="Employment type" options={TYPES} value={get('type')} onChange={(v) => update('type', v)} />
      <CheckGroup title="Work mode" options={MODES} value={get('workMode')} onChange={(v) => update('workMode', v)} />
      <div>
        <label className="label">Your experience</label>
        <select className="input" value={get('experience')} onChange={(e) => update('experience', e.target.value)}>
          <option value="">Any</option>
          {[0, 1, 2, 3, 5, 8].map((n) => <option key={n} value={n}>{n === 0 ? 'Fresher' : `${n} years`}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Minimum salary (yearly)</label>
        <select className="input" value={get('salaryMin')} onChange={(e) => update('salaryMin', e.target.value)}>
          <option value="">Any</option>
          {[300000, 500000, 800000, 1200000, 2000000].map((n) => <option key={n} value={n}>₹{n / 100000} lakh+</option>)}
        </select>
      </div>
      <div>
        <label className="label">Posted</label>
        <select className="input" value={get('posted')} onChange={(e) => update('posted', e.target.value)}>
          <option value="">Any time</option>
          <option value="1">Last 24 hours</option>
          <option value="3">Last 3 days</option>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
        </select>
      </div>
      <button className="btn-outline w-full" onClick={() => { setQ(''); setParams({}); }}>Clear all filters</button>
    </div>
  );

  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); update('q', q); }} className="mb-6 flex gap-2">
        <input className="input" placeholder="Search by title, skill, company or keyword" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn-primary">Search</button>
        <button type="button" className="btn-outline lg:hidden" onClick={() => setShowFilters(!showFilters)}>Filters</button>
      </form>
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className={`card h-fit ${showFilters ? '' : 'hidden'} lg:block`}>{filters}</aside>
        <div>
          <div className="mb-4 flex items-center justify-between">
            <p className="muted">{data ? `${data.total} jobs found` : 'Searching…'}</p>
            <select className="input w-auto" value={get('sort') || 'newest'} onChange={(e) => update('sort', e.target.value)}>
              <option value="newest">Newest first</option>
              <option value="salary">Highest salary</option>
              {user?.role === 'seeker' && <option value="match">Best match</option>}
            </select>
          </div>
          {!data ? <Spinner /> : data.jobs.length === 0 ? <Empty title="No jobs match these filters">Try removing a filter or searching for something broader.</Empty> : (
            <>
              <div className="grid gap-4 xl:grid-cols-2">
                {data.jobs.map((j) => <JobCard key={j._id} job={j} saved={saved.has(j._id)} onSave={user?.role === 'seeker' ? toggleSave : null} />)}
              </div>
              {data.pages > 1 && (
                <div className="mt-6 flex justify-center gap-2">
                  {Array.from({ length: data.pages }, (_, i) => i + 1).map((p) => (
                    <button key={p} onClick={() => update('page', p)} className={p === data.page ? 'btn-primary btn-sm' : 'btn-outline btn-sm'}>{p}</button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
