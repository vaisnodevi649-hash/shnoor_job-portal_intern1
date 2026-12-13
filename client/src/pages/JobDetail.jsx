import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errMsg, salary, ago } from '../api';
import { Spinner, Logo, Badge, Match, Modal, JobCard } from '../components/ui';
import { useApp } from '../context';

function ApplyModal({ job, onClose, onDone }) {
  const { notify } = useApp();
  const [resumes, setResumes] = useState(null);
  const [resumeId, setResumeId] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/users/me/resumes').then((r) => {
      setResumes(r.data);
      setResumeId((r.data.find((x) => x.isPrimary) || r.data[0])?._id || '');
    });
  }, []);

  const submit = async () => {
    setBusy(true);
    try {
      await api.post('/applications', { jobId: job._id, resumeId, coverLetter });
      notify('Application sent!');
      onDone();
    } catch (e) {
      notify(errMsg(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Apply for ${job.title}`} onClose={onClose}>
      {!resumes ? <Spinner /> : resumes.length === 0 ? (
        <p>You need a resume to apply. <Link to="/resumes" className="link">Upload one now</Link>.</p>
      ) : (
        <div className="space-y-4">
          <div>
            <label className="label">Resume</label>
            <select className="input" value={resumeId} onChange={(e) => setResumeId(e.target.value)}>
              {resumes.map((r) => <option key={r._id} value={r._id}>{r.originalName}{r.isPrimary ? ' (primary)' : ''}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Cover letter (optional)</label>
            <textarea rows={5} className="input" value={coverLetter} onChange={(e) => setCoverLetter(e.target.value)} placeholder="Why are you a good fit for this role?" />
          </div>
          <p className="muted text-xs">Your profile details will be shared with the recruiter.</p>
          <button disabled={busy} onClick={submit} className="btn-primary w-full">{busy ? 'Sending…' : 'Submit application'}</button>
        </div>
      )}
    </Modal>
  );
}

export function ReportButton({ type, id }) {
  const { user, notify } = useApp();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  if (!user) return null;
  const send = async () => {
    try {
      await api.post('/companies/reports', { targetType: type, targetId: id, reason });
      notify('Thanks, our team will review this.');
      setOpen(false);
    } catch (e) {
      notify(errMsg(e), 'error');
    }
  };
  return (
    <>
      <button onClick={() => setOpen(true)} className="text-xs text-slate-400 hover:text-rose-500">Report</button>
      {open && (
        <Modal title="Report content" onClose={() => setOpen(false)}>
          <textarea rows={3} className="input" placeholder="What's wrong? e.g. spam, fake job, offensive" value={reason} onChange={(e) => setReason(e.target.value)} />
          <button disabled={!reason.trim()} onClick={send} className="btn-danger mt-3 w-full">Send report</button>
        </Modal>
      )}
    </>
  );
}

export default function JobDetail() {
  const { id } = useParams();
  const { user, setUser, notify } = useApp();
  const nav = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [applying, setApplying] = useState(false);

  const load = () => api.get(`/jobs/${id}`).then((r) => setData(r.data)).catch((e) => setError(errMsg(e)));
  useEffect(() => { setData(null); load(); }, [id]);

  if (error) return <p className="py-20 text-center">{error}</p>;
  if (!data) return <Spinner />;
  const { job, match, gap, application, similar } = data;
  const c = job.company;

  const toggleSave = async () => {
    const { data: r } = await api.post(`/users/me/saved/${job._id}`);
    setUser({ ...user, savedJobs: r.savedJobs });
    setData({ ...data, saved: r.saved });
    notify(r.saved ? 'Job saved' : 'Removed from saved jobs');
  };

  const Section = ({ title, items }) => items?.length ? (
    <div>
      <h3 className="mb-2 font-semibold">{title}</h3>
      <ul className="list-disc space-y-1 pl-5 text-sm">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </div>
  ) : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <div className="card">
          <div className="flex flex-wrap items-start gap-4">
            <Logo src={c.logo} name={c.name} size="h-16 w-16" />
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-bold">{job.title}</h1>
              <Link to={`/companies/${c._id}`} className="link">{c.name}</Link>
              <p className="muted">{job.location} · Posted {ago(job.publishedAt || job.createdAt)} · {job.views} views</p>
            </div>
            {job.status !== 'published' && <Badge status={job.status} />}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="chip">{job.category}</span>
            <span className="chip">{job.employmentType}</span>
            <span className="chip">{job.workMode}</span>
            <span className="chip">{job.experienceMin ? `${job.experienceMin}+ years` : 'Freshers welcome'}</span>
            <span className="chip">{job.openings} opening{job.openings > 1 ? 's' : ''}</span>
          </div>
          <p className="mt-4 text-lg font-semibold">{salary(job)}</p>

          <div className="mt-5 flex flex-wrap gap-2">
            {!user && <Link to="/login" className="btn-primary">Log in to apply</Link>}
            {user?.role === 'seeker' && (application ? (
              <span className="btn-outline cursor-default">Applied · <Badge status={application.status} /></span>
            ) : job.status === 'published' && <button onClick={() => setApplying(true)} className="btn-primary">Apply now</button>)}
            {user?.role === 'seeker' && <button onClick={toggleSave} className="btn-outline">{data.saved ? '★ Saved' : '☆ Save'}</button>}
            {user?.role === 'seeker' && <button onClick={() => nav(`/messages/${job.recruiter._id}`)} className="btn-outline">Message recruiter</button>}
            {user && String(user._id) === String(job.recruiter._id) && <Link to={`/recruiter/jobs/${job._id}/edit`} className="btn-outline">Edit job</Link>}
          </div>
        </div>

        <div className="card space-y-5">
          <div>
            <h3 className="mb-2 font-semibold">About the role</h3>
            <p className="whitespace-pre-line text-sm leading-relaxed">{job.description}</p>
          </div>
          <Section title="Responsibilities" items={job.responsibilities} />
          <Section title="Qualifications" items={job.qualifications} />
          <div>
            <h3 className="mb-2 font-semibold">Required skills</h3>
            <div className="flex flex-wrap gap-1.5">
              {job.skills.map((s) => (
                <span key={s} className={`chip ${match ? (match.matched.includes(s) ? '!bg-emerald-100 !text-emerald-700 dark:!bg-emerald-900/40 dark:!text-emerald-300' : '!bg-rose-50 !text-rose-600 dark:!bg-rose-900/30 dark:!text-rose-300') : ''}`}>{s}</span>
              ))}
            </div>
          </div>
          <div className="text-right"><ReportButton type="job" id={job._id} /></div>
        </div>
      </div>

      <aside className="space-y-6">
        {match && (
          <div className="card">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Your match</h3>
              <Match score={match.score} />
            </div>
            <div className="mt-4 space-y-2 text-sm">
              {Object.entries(match.breakdown).map(([k, v]) => (
                <div key={k}>
                  <div className="flex justify-between capitalize"><span>{k}</span><span>{v}%</span></div>
                  <div className="mt-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800"><div className="h-1.5 rounded-full bg-indigo-500" style={{ width: `${v}%` }} /></div>
                </div>
              ))}
            </div>
            <h4 className="mt-5 font-medium">Skill gap</h4>
            <p className="muted mt-1">{gap.summary}</p>
            {gap.experienceGap > 0 && <p className="muted mt-1">This role asks for about {gap.experienceGap} more year(s) of experience than your profile shows.</p>}
            {gap.learning.length > 0 && (
              <ul className="mt-2 space-y-1 text-sm">
                {gap.learning.map((l) => <li key={l.skill}>• {l.skill} – <a href={l.search} target="_blank" rel="noreferrer" className="link">find a course</a></li>)}
              </ul>
            )}
            <p className="muted mt-3 text-xs">Based on your profile skills and primary resume. <Link to="/profile" className="link">Update your skills</Link></p>
          </div>
        )}
        <div className="card">
          <h3 className="font-semibold">About {c.name}</h3>
          <p className="mt-2 text-sm">{c.description}</p>
          <p className="muted mt-2">{c.industry} · {c.location} · {c.size} employees</p>
          {c.website && <a href={c.website} target="_blank" rel="noreferrer" className="link mt-2 block text-sm">{c.website}</a>}
          <Link to={`/companies/${c._id}`} className="btn-outline btn-sm mt-3">View company</Link>
        </div>
        {similar?.length > 0 && (
          <div>
            <h3 className="mb-3 font-semibold">Similar jobs</h3>
            <div className="space-y-3">{similar.map((j) => <JobCard key={j._id} job={j} />)}</div>
          </div>
        )}
      </aside>

      {applying && <ApplyModal job={job} onClose={() => setApplying(false)} onDone={() => { setApplying(false); load(); }} />}
    </div>
  );
}
