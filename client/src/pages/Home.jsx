import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';
import { JobCard } from '../components/ui';
import { useApp } from '../context';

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
    <div className="-mt-8 space-y-14">
      <section className="relative overflow-hidden bg-slate-950 px-6 py-16 text-white sm:px-12 sm:py-20">
        <div className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:44px_44px]" />
        <div className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[44rem] -translate-x-1/2 rounded-full bg-indigo-600/40 blur-3xl" />
        <div className="relative mx-auto max-w-3xl text-center">
          <span className="inline-block border border-white/20 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">Jobs that fit your skills</span>
          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
            Find a job that <span className="bg-gradient-to-r from-indigo-300 to-amber-300 bg-clip-text text-transparent">fits you</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-slate-400">Search openings, see how well your skills match each one, and track every application in one place.</p>
          <form onSubmit={search} className="mx-auto mt-10 flex max-w-2xl flex-col border border-white/15 bg-white p-1.5 sm:flex-row">
            <label className="flex flex-1 items-center gap-2 px-3 text-slate-400">
              <input className="w-full bg-transparent py-2.5 text-slate-900 outline-none placeholder:text-slate-400" placeholder="Job title, skill or company" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
            <label className="flex items-center gap-2 border-slate-200 px-3 text-slate-400 sm:w-44 sm:border-l">
              <input className="w-full bg-transparent py-2.5 text-slate-900 outline-none placeholder:text-slate-400" placeholder="Location" value={location} onChange={(e) => setLocation(e.target.value)} />
            </label>
            <button className="btn-primary px-6">Search</button>
          </form>
          {!user && (
            <p className="mt-6 text-sm text-slate-400">
              Hiring? <Link to="/register?role=recruiter" className="font-semibold text-white underline underline-offset-4">Post a job for free</Link>
            </p>
          )}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold">Browse by category</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {cats.map((c) => (
            <Link key={c.name} to={`/jobs?category=${encodeURIComponent(c.name)}`} className="card group border-t-4 border-t-transparent text-left transition hover:-translate-y-0.5 hover:border-t-indigo-600">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{c.name}</p>
              <p className="mt-3 text-2xl font-bold text-indigo-700 dark:text-indigo-400">{c.count}</p>
              <p className="muted text-xs">open roles</p>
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
