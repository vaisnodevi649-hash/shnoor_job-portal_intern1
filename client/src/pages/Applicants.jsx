import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg, ago } from '../api';
import { Spinner, Badge, Match, Empty, Modal } from '../components/ui';
import { useApp } from '../context';
import { InterviewForm } from './Interviews';

const STATUSES = ['Applied', 'Under Review', 'Shortlisted', 'Interview', 'Selected', 'Rejected'];

function ProfileModal({ app, onClose }) {
  const [u, setU] = useState(null);
  useEffect(() => { api.get(`/users/${app.seeker._id}`).then((r) => setU(r.data)); }, [app]);

  const download = async () => {
    const res = await api.get(`/users/${app.seeker._id}/resumes/${app.resumeId}/file`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = app.resumeName || 'resume';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal title={app.seeker.name} onClose={onClose}>
      {!u ? <Spinner /> : (
        <div className="space-y-4 text-sm">
          <p className="muted">{u.headline} · {u.location} · {u.experienceYears || 0} yrs experience</p>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1"><span><b>Email:</b> {u.email}</span>{u.phone && <span><b>Phone:</b> {u.phone}</span>}</p>
          {u.bio && <p>{u.bio}</p>}
          <div className="flex flex-wrap gap-1">{(u.skills || []).map((s) => <span key={s} className="chip">{s}</span>)}</div>
          {u.education?.length > 0 && <div><p className="font-medium">Education</p>{u.education.map((e, i) => <p key={i}>{e.degree} {e.field}, {e.school} ({e.startYear}–{e.endYear})</p>)}</div>}
          {u.experience?.length > 0 && <div><p className="font-medium">Experience</p>{u.experience.map((e, i) => <p key={i}>{e.title} at {e.company} ({e.startDate} – {e.endDate})</p>)}</div>}
          {u.certifications?.length > 0 && <div><p className="font-medium">Certifications</p>{u.certifications.map((c, i) => <p key={i}>{c.name} – {c.issuer} {c.year}</p>)}</div>}
          {u.portfolio?.length > 0 && <div className="flex flex-wrap gap-3">{u.portfolio.map((p, i) => <a key={i} href={p.url} target="_blank" rel="noreferrer" className="link">{p.label || p.url}</a>)}</div>}
          {app.coverLetter && <div><p className="font-medium">Cover letter</p><p className="whitespace-pre-line">{app.coverLetter}</p></div>}
          {app.resumeId && <button onClick={() => download().catch(() => alert('Resume file is not available'))} className="btn-outline btn-sm">Download resume ({app.resumeName})</button>}
        </div>
      )}
    </Modal>
  );
}

export function Applicants() {
  const { id } = useParams();
  const { notify } = useApp();
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState('');
  const [viewing, setViewing] = useState(null);
  const [scheduling, setScheduling] = useState(null);

  const load = () => api.get(`/jobs/${id}/applicants`, { params: { status: filter || undefined } }).then((r) => setData(r.data));
  useEffect(() => { load(); }, [id, filter]);

  const setStatus = async (appId, status) => {
    try {
      await api.patch(`/applications/${appId}/status`, { status });
      notify(`Moved to ${status}`);
      load();
    } catch (e) {
      notify(errMsg(e), 'error');
    }
  };
  const schedule = async (f) => {
    try {
      await api.post(`/applications/${scheduling._id}/interview`, f);
      notify('Interview scheduled and candidate notified');
      setScheduling(null);
      load();
    } catch (e) {
      notify(errMsg(e), 'error');
    }
  };

  if (!data) return <Spinner />;
  const { job, applications } = data;

  return (
    <div className="space-y-6">
      <div>
        <Link to="/recruiter" className="link text-sm">← Dashboard</Link>
        <h1 className="mt-1 text-2xl font-bold">Applicants for {job.title}</h1>
        <p className="muted">Sorted by match score. Required skills: {job.skills.join(', ')}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {['', ...STATUSES].map((s) => <button key={s} onClick={() => setFilter(s)} className={filter === s ? 'btn-primary btn-sm' : 'btn-outline btn-sm'}>{s || 'All'}</button>)}
      </div>
      {applications.length === 0 ? <Empty title="No applicants here yet" /> : (
        <div className="space-y-3">
          {applications.map((a) => {
            const matched = (a.seeker?.skills || []).filter((s) => job.skills.includes(s));
            return (
              <div key={a._id} className="card flex flex-wrap items-center gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-700">{a.seeker?.name?.[0]}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button onClick={() => setViewing(a)} className="font-semibold hover:text-indigo-600">{a.seeker?.name}</button>
                    <Match score={a.matchScore} />
                  </div>
                  <p className="muted">{a.seeker?.headline} · applied {ago(a.createdAt)}</p>
                  <p className="mt-1 text-xs text-slate-500">Has {matched.length}/{job.skills.length} skills{matched.length > 0 && `: ${matched.join(', ')}`}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select className="input w-auto py-1 text-xs" value={a.status} onChange={(e) => setStatus(a._id, e.target.value)}>
                    {STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                  <button onClick={() => setViewing(a)} className="btn-outline btn-sm">Profile</button>
                  <button onClick={() => setScheduling(a)} className="btn-outline btn-sm">Schedule interview</button>
                  <Link to={`/messages/${a.seeker?._id}`} className="btn-outline btn-sm">Message</Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {viewing && <ProfileModal app={viewing} onClose={() => setViewing(null)} />}
      {scheduling && <InterviewForm title={`Interview with ${scheduling.seeker.name}`} onClose={() => setScheduling(null)} onSubmit={schedule} />}
    </div>
  );
}

export function Candidates() {
  const [list, setList] = useState(null);
  const [status, setStatus] = useState('Shortlisted');
  useEffect(() => { setList(null); api.get('/applications/received', { params: { status: status || undefined } }).then((r) => setList(r.data)); }, [status]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Candidates</h1>
      <div className="flex flex-wrap gap-2">
        {['', ...STATUSES].map((s) => <button key={s} onClick={() => setStatus(s)} className={status === s ? 'btn-primary btn-sm' : 'btn-outline btn-sm'}>{s || 'All'}</button>)}
      </div>
      {!list ? <Spinner /> : list.length === 0 ? <Empty title="No candidates at this stage" /> : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Candidate</th><th>Job</th><th>Match</th><th>Status</th><th>Updated</th><th></th></tr></thead>
            <tbody>
              {list.map((a) => (
                <tr key={a._id}>
                  <td><p className="font-medium">{a.seeker?.name}</p><p className="muted text-xs">{a.seeker?.email}</p></td>
                  <td>{a.job?.title}</td>
                  <td><Match score={a.matchScore} /></td>
                  <td><Badge status={a.status} /></td>
                  <td className="muted">{ago(a.updatedAt)}</td>
                  <td className="text-right">{a.job && <Link to={`/recruiter/jobs/${a.job._id}/applicants`} className="link text-sm">Open</Link>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
