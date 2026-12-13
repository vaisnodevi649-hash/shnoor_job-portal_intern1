import { useState } from 'react';
import { Link } from 'react-router-dom';
import { salary, ago } from '../api';

export const Spinner = () => (
  <div className="flex justify-center py-16"><div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" /></div>
);

export const Empty = ({ title, children }) => (
  <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
    <p className="font-medium">{title}</p>
    {children && <div className="muted mt-1">{children}</div>}
  </div>
);

const STATUS_COLORS = {
  Applied: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
  'Under Review': 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  Shortlisted: 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300',
  Interview: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300',
  Selected: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  Rejected: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
  published: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  draft: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  closed: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
  Scheduled: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300',
  Completed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  Cancelled: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
  open: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  resolved: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  dismissed: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};
export const Badge = ({ status }) => (
  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_COLORS[status] || 'bg-slate-100'}`}>{status}</span>
);

export const Match = ({ score }) => {
  if (score == null) return null;
  const c = score >= 70 ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30' : score >= 45 ? 'text-amber-600 bg-amber-50 dark:bg-amber-900/30' : 'text-slate-500 bg-slate-100 dark:bg-slate-800';
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${c}`}>{score}% match</span>;
};

export const Logo = ({ src, name, size = 'h-12 w-12' }) =>
  src ? <img src={src} alt="" className={`${size} shrink-0 rounded-lg object-cover`} /> : (
    <div className={`${size} flex shrink-0 items-center justify-center rounded-lg bg-indigo-100 font-bold text-indigo-700`}>{(name || '?')[0]}</div>
  );

export const Stars = ({ value = 0, onChange }) => (
  <span className="inline-flex">
    {[1, 2, 3, 4, 5].map((n) => (
      <button key={n} type="button" disabled={!onChange} onClick={() => onChange?.(n)}
        className={`text-lg leading-none ${n <= Math.round(value) ? 'text-amber-400' : 'text-slate-300 dark:text-slate-600'} ${onChange ? 'cursor-pointer' : 'cursor-default'}`}>★</button>
    ))}
  </span>
);

export function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="card max-h-[90vh] w-full max-w-lg overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button onClick={onClose} className="text-2xl leading-none text-slate-400 hover:text-slate-600">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

// Type a value and press Enter or comma to add it.
export function TagInput({ value = [], onChange, placeholder }) {
  const [text, setText] = useState('');
  const add = () => {
    const v = text.trim().toLowerCase();
    if (v && !value.includes(v)) onChange([...value, v]);
    setText('');
  };
  return (
    <div className="input flex flex-wrap gap-1.5">
      {value.map((t) => (
        <span key={t} className="chip">{t}<button type="button" onClick={() => onChange(value.filter((x) => x !== t))}>×</button></span>
      ))}
      <input className="min-w-24 flex-1 bg-transparent outline-none" value={text} placeholder={placeholder}
        onChange={(e) => setText(e.target.value)} onBlur={add}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } }} />
    </div>
  );
}

export function JobCard({ job, saved, onSave }) {
  const c = job.company || {};
  return (
    <div className="card flex gap-4 transition hover:border-indigo-300 dark:hover:border-indigo-700">
      <Logo src={c.logo} name={c.name} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link to={`/jobs/${job._id}`} className="font-semibold hover:text-indigo-600">{job.title}</Link>
            <p className="muted truncate">{c.name} · {job.location}</p>
          </div>
          {onSave && (
            <button onClick={() => onSave(job._id)} title={saved ? 'Remove from saved' : 'Save job'} className={`text-xl ${saved ? 'text-indigo-600' : 'text-slate-300 hover:text-indigo-400'}`}>
              {saved ? '★' : '☆'}
            </button>
          )}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="chip">{job.employmentType}</span>
          <span className="chip">{job.workMode}</span>
          <span className="chip">{job.experienceMin ? `${job.experienceMin}+ yrs` : 'Fresher'}</span>
          <Match score={job.matchScore} />
        </div>
        <div className="mt-2 flex items-center justify-between text-sm">
          <span className="font-medium text-slate-700 dark:text-slate-300">{salary(job)}</span>
          <span className="muted">{ago(job.publishedAt || job.createdAt)}</span>
        </div>
      </div>
    </div>
  );
}

export const Stat = ({ label, value, hint }) => (
  <div className="card">
    <p className="muted">{label}</p>
    <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{value}</p>
    {hint && <p className="muted mt-1 text-xs">{hint}</p>}
  </div>
);
