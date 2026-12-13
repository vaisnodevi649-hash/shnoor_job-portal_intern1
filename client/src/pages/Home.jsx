import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';
import { JobCard } from '../components/ui';
import { useApp } from '../context';

const ICONS = { 'Software Development': '💻', Marketing: '📣', Finance: '💰', HR: '🤝', Design: '🎨', 'Data Science': '📊' };

export default function Home() {
  const { user } = useApp();
  const [q, setQ] = useState('');
  const [location, setLocation] = useState('');
  const [cats, setCats] = useState([]);
  const [jobs, setJobs] = useState([]);
  const nav = useNavigate();

  useEffect(() => {
    api.get('/jobs/categories').then((r) => setCats(r.data));
    api.get('/jobs', { params: { limit: 6 } }).then((r) => setJobs(r.data.jobs));
  }, []);

  const search = (e) => {
    e.preventDefault();
    nav(`/jobs?${new URLSearchParams({ ...(q && { q }), ...(location && { location }) })}`);
  };

  return (
    <div className="space-y-12">
      <section className="rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 px-6 py-14 text-center text-white sm:px-12">
        <h1 className="text-3xl font-bold text-white sm:text-5xl">Find a job that fits you</h1>
        <p className="mx-auto mt-3 max-w-xl text-indigo-100">Search openings, see how well your skills match each one, and track every application in one place.</p>
        <form onSubmit={search} className="mx-auto mt-8 flex max-w-2xl flex-col gap-2 rounded-xl bg-white p-2 sm:flex-row">
          <input className="input border-0 text-slate-800" placeholder="Job title, skill or company" value={q} onChange={(e) => setQ(e.target.value)} />
          <input className="input border-0 text-slate-800 sm:max-w-48" placeholder="Location" value={location} onChange={(e) => setLocation(e.target.value)} />
          <button className="btn-primary">Search</button>
        </form>
        {!user && (
          <p className="mt-6 text-sm text-indigo-100">
            Hiring? <Link to="/register?role=recruiter" className="font-semibold text-white underline">Post a job for free</Link>
          </p>
        )}
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold">Browse by category</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {cats.map((c) => (
            <Link key={c.name} to={`/jobs?category=${encodeURIComponent(c.name)}`} className="card text-center transition hover:border-indigo-400">
              <div className="text-3xl">{ICONS[c.name]}</div>
              <p className="mt-2 text-sm font-medium">{c.name}</p>
              <p className="muted text-xs">{c.count} open</p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Latest jobs</h2>
          <Link to="/jobs" className="link text-sm">See all →</Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {jobs.map((j) => <JobCard key={j._id} job={j} />)}
        </div>
      </section>
    </div>
  );
}
