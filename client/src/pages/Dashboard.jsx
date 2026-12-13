import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg, ago } from '../api';
import { Spinner, Stat, Badge, Match, Logo, JobCard, Empty } from '../components/ui';
import { useApp } from '../context';

export default function Dashboard() {
  const { user, notify } = useApp();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('applied');

  const load = () => api.get('/users/me/dashboard').then((r) => setData(r.data));
  useEffect(() => { load(); }, []);
  if (!data) return <Spinner />;
  const { completion, recommended, applications, saved, interviews, statusCounts } = data;

  const withdraw = async (id) => {
    if (!confirm('Withdraw this application?')) return;
    try {
      await api.delete(`/applications/${id}`);
      notify('Application withdrawn');
      load();
    } catch (e) {
      notify(errMsg(e), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Hi {user.name.split(' ')[0]} 👋</h1>
        <p className="muted">Here's where your job search stands.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Applications" value={applications.length} />
        <Stat label="Shortlisted" value={(statusCounts.Shortlisted || 0) + (statusCounts.Interview || 0)} />
        <Stat label="Upcoming interviews" value={interviews.length} />
        <Stat label="Saved jobs" value={saved.length} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <div className="card">
            <div className="mb-4 flex gap-2 border-b border-slate-200 dark:border-slate-800">
              {[['applied', `Applied (${applications.length})`], ['saved', `Saved (${saved.length})`]].map(([k, l]) => (
                <button key={k} onClick={() => setTab(k)} className={`-mb-px border-b-2 px-3 pb-2 text-sm font-medium ${tab === k ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'}`}>{l}</button>
              ))}
            </div>
            {tab === 'applied' ? (applications.length === 0 ? <Empty title="No applications yet"><Link to="/jobs" className="link">Browse jobs</Link></Empty> : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {applications.map((a) => a.job && (
                  <div key={a._id} className="flex flex-wrap items-center gap-3 py-3">
                    <Logo src={a.job.company?.logo} name={a.job.company?.name} size="h-10 w-10" />
                    <div className="min-w-0 flex-1">
                      <Link to={`/jobs/${a.job._id}`} className="font-medium hover:text-indigo-600">{a.job.title}</Link>
                      <p className="muted text-xs">{a.job.company?.name} · applied {ago(a.createdAt)}</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {a.history.map((h, i) => <span key={i} className="text-[11px] text-slate-400">{i > 0 && '→ '}{h.status}</span>)}
                      </div>
                    </div>
                    <Badge status={a.status} />
                    {['Applied', 'Under Review'].includes(a.status) && <button onClick={() => withdraw(a._id)} className="text-xs text-rose-500 hover:underline">Withdraw</button>}
                  </div>
                ))}
              </div>
            )) : (saved.length === 0 ? <Empty title="No saved jobs">Tap ☆ on any job to save it for later.</Empty> : (
              <div className="grid gap-3 md:grid-cols-2">{saved.map((j) => <JobCard key={j._id} job={j} />)}</div>
            ))}
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Recommended for you</h2>
              <Link to="/jobs?sort=match" className="link text-sm">More →</Link>
            </div>
            {recommended.length === 0 ? <Empty title="Add skills to get recommendations" /> : (
              <div className="grid gap-3 md:grid-cols-2">
                {recommended.map(({ job, match }) => (
                  <div key={job._id}>
                    <JobCard job={{ ...job, matchScore: match.score }} />
                    {match.missing.length > 0 && <p className="muted mt-1 px-1 text-xs">Missing: {match.missing.slice(0, 4).join(', ')}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <aside className="space-y-6">
          <div className="card">
            <h3 className="font-semibold">Profile strength</h3>
            <div className="mt-3 flex items-center gap-3">
              <div className="h-2 flex-1 rounded-full bg-slate-200 dark:bg-slate-800"><div className="h-2 rounded-full bg-emerald-500" style={{ width: `${completion.percent}%` }} /></div>
              <span className="text-sm font-semibold">{completion.percent}%</span>
            </div>
            {completion.missing.length > 0 && (
              <>
                <p className="muted mt-3">Add these to stand out:</p>
                <ul className="mt-1 space-y-0.5 text-sm">{completion.missing.slice(0, 5).map((m) => <li key={m}>• {m}</li>)}</ul>
              </>
            )}
            <Link to="/profile" className="btn-outline btn-sm mt-4 w-full">Edit profile</Link>
          </div>
          <div className="card">
            <h3 className="mb-3 font-semibold">Upcoming interviews</h3>
            {interviews.length === 0 ? <p className="muted">None scheduled.</p> : interviews.map((i) => (
              <div key={i._id} className="mb-3 rounded-lg bg-indigo-50 p-3 text-sm dark:bg-indigo-950/50">
                <p className="font-medium">{i.job?.title}</p>
                <p>{i.date} at {i.time} · {i.mode}</p>
                {i.meetingLink && <a href={i.meetingLink} target="_blank" rel="noreferrer" className="link">Join link</a>}
              </div>
            ))}
            <Link to="/interviews" className="link text-sm">All interviews →</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
