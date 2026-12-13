import { useEffect, useRef, useState } from 'react';
import api, { errMsg, ago } from '../api';
import { Spinner, Empty } from '../components/ui';
import { useApp } from '../context';

function Analysis({ a, onAddSkills }) {
  const color = a.score >= 75 ? 'text-emerald-600' : a.score >= 50 ? 'text-amber-600' : 'text-rose-600';
  return (
    <div className="card space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Resume analysis</h2>
        <span className={`text-3xl font-bold ${color}`}>{a.score}<span className="text-base text-slate-400">/100</span></span>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div><p className="muted">Experience found</p><p className="font-medium">{a.experienceYears ? `${a.experienceYears}+ years` : 'Not stated'}</p></div>
        <div><p className="muted">Qualifications</p><p className="font-medium">{a.qualifications.join(', ') || 'Not found'}</p></div>
        <div><p className="muted">Length</p><p className="font-medium">{a.wordCount} words</p></div>
      </div>
      <div>
        <div className="flex items-center justify-between">
          <p className="label">Skills found ({a.skills.length})</p>
          {a.skills.length > 0 && <button onClick={() => onAddSkills(a.skills)} className="link text-xs">Add all to my profile</button>}
        </div>
        <div className="flex flex-wrap gap-1.5">{a.skills.length ? a.skills.map((s) => <span key={s} className="chip">{s}</span>) : <span className="muted">None detected</span>}</div>
      </div>
      <div>
        <p className="label">Sections</p>
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(a.sections).map(([k, ok]) => <span key={k} className={`chip capitalize ${ok ? '!bg-emerald-100 !text-emerald-700' : '!bg-rose-50 !text-rose-600'}`}>{k}: {ok ? 'found' : 'missing'}</span>)}
        </div>
      </div>
      {a.suggestions.length > 0 && (
        <div>
          <p className="label">How to improve</p>
          <ol className="list-decimal space-y-1 pl-5 text-sm marker:font-semibold marker:text-amber-600">{a.suggestions.map((s, i) => <li key={i}>{s}</li>)}</ol>
        </div>
      )}
    </div>
  );
}

export default function Resumes() {
  const { user, setUser, notify } = useApp();
  const [list, setList] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [busy, setBusy] = useState(false);
  const input = useRef();
  const replaceInput = useRef();
  const [replacing, setReplacing] = useState(null);

  useEffect(() => { api.get('/users/me/resumes').then((r) => setList(r.data)); }, []);

  const upload = async (file, rid) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('resume', file);
    setBusy(true);
    try {
      const { data } = rid ? await api.put(`/users/me/resumes/${rid}`, fd) : await api.post('/users/me/resumes', fd);
      setAnalysis({ ...data.analysis, name: data.resume.originalName });
      const r = await api.get('/users/me/resumes');
      setList(r.data);
      notify(rid ? 'Resume updated' : 'Resume uploaded');
    } catch (e) {
      notify(errMsg(e), 'error');
    } finally {
      setBusy(false);
      input.current.value = '';
      replaceInput.current.value = '';
    }
  };

  const act = async (fn, msg) => {
    try {
      const { data } = await fn();
      setList(data);
      notify(msg);
    } catch (e) {
      notify(errMsg(e), 'error');
    }
  };

  const analyze = async (r) => {
    const { data } = await api.get(`/users/me/resumes/${r._id}/analysis`);
    setAnalysis({ ...data, name: r.originalName });
  };

  const download = async (r) => {
    const res = await api.get(`/users/${user._id}/resumes/${r._id}/file`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = r.originalName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const addSkills = async (skills) => {
    const merged = [...new Set([...(user.skills || []), ...skills])];
    const { data } = await api.put('/users/me', { skills: merged });
    setUser(data.user);
    notify(`Profile now has ${merged.length} skills`);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Resumes</h1>
          <p className="muted">PDF or DOCX, up to 5 MB. You can keep up to 5.</p>
        </div>
        <button disabled={busy} onClick={() => input.current.click()} className="btn-primary">{busy ? 'Uploading…' : 'Upload resume'}</button>
        <input ref={input} type="file" hidden accept=".pdf,.docx" onChange={(e) => upload(e.target.files[0])} />
        <input ref={replaceInput} type="file" hidden accept=".pdf,.docx" onChange={(e) => upload(e.target.files[0], replacing)} />
      </div>

      {!list ? <Spinner /> : list.length === 0 ? <Empty title="No resumes yet">Upload one to apply for jobs and get an instant analysis.</Empty> : (
        <div className="card divide-y divide-slate-100 p-0 dark:divide-slate-800">
          {list.map((r) => (
            <div key={r._id} className="flex flex-wrap items-center gap-3 p-4">
              <span className={`w-14 border py-1 text-center text-xs font-bold ${r.mimetype === 'application/pdf' ? 'border-rose-300 text-rose-700' : 'border-sky-300 text-sky-700'}`}>{r.mimetype === 'application/pdf' ? 'PDF' : 'DOCX'}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{r.originalName} {r.isPrimary && <span className="chip ml-1">Primary</span>}</p>
                <p className="muted text-xs">{Math.round(r.size / 1024)} KB · uploaded {ago(r.uploadedAt)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => analyze(r)} className="btn-outline btn-sm">Analyze</button>
                <button onClick={() => download(r)} className="btn-outline btn-sm">Download</button>
                <button onClick={() => { setReplacing(r._id); replaceInput.current.click(); }} className="btn-outline btn-sm">Replace</button>
                {!r.isPrimary && <button onClick={() => act(() => api.patch(`/users/me/resumes/${r._id}/primary`), 'Primary resume set')} className="btn-outline btn-sm">Make primary</button>}
                <button onClick={() => confirm('Delete this resume?') && act(() => api.delete(`/users/me/resumes/${r._id}`), 'Resume deleted')} className="btn-sm btn text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950">Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {analysis && (
        <>
          <p className="muted">Analysis of <b>{analysis.name}</b></p>
          <Analysis a={analysis} onAddSkills={addSkills} />
        </>
      )}
    </div>
  );
}
