import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api, { errMsg } from '../api';
import { Spinner, TagInput } from '../components/ui';
import { useApp } from '../context';

const CATEGORIES = ['Software Development', 'Marketing', 'Finance', 'HR', 'Design', 'Data Science'];
const BLANK = { title: '', category: CATEGORIES[0], description: '', responsibilities: '', qualifications: '', skills: [], salaryMin: '', salaryMax: '',
  experienceMin: 0, employmentType: 'Full-time', workMode: 'Onsite', location: '', openings: 1, deadline: '', status: 'published' };

export default function JobForm() {
  const { id } = useParams();
  const nav = useNavigate();
  const { notify } = useApp();
  const [f, setF] = useState(id ? null : BLANK);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    api.get(`/jobs/${id}`).then(({ data: { job } }) => setF({
      ...BLANK, ...job,
      responsibilities: (job.responsibilities || []).join('\n'),
      qualifications: (job.qualifications || []).join('\n'),
      deadline: job.deadline ? job.deadline.slice(0, 10) : '',
    }));
  }, [id]);
  if (!f) return <Spinner />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const lines = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean);

  const submit = async (status) => {
    setBusy(true);
    const body = {
      ...f, status,
      responsibilities: lines(f.responsibilities), qualifications: lines(f.qualifications),
      salaryMin: f.salaryMin === '' ? undefined : Number(f.salaryMin), salaryMax: f.salaryMax === '' ? undefined : Number(f.salaryMax),
      experienceMin: Number(f.experienceMin) || 0, openings: Number(f.openings) || 1, deadline: f.deadline || undefined,
    };
    try {
      const { data } = id ? await api.put(`/jobs/${id}`, body) : await api.post('/jobs', body);
      notify(status === 'draft' ? 'Saved as draft' : id ? 'Job updated' : 'Job published');
      nav(status === 'draft' ? '/recruiter' : `/jobs/${data._id}`);
    } catch (e) {
      notify(errMsg(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit('published'); }} className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold">{id ? 'Edit job' : 'Post a new job'}</h1>
      <div className="card grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="label">Job title</label><input required className="input" value={f.title} onChange={set('title')} placeholder="e.g. Senior React Developer" /></div>
        <div><label className="label">Category</label><select className="input" value={f.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
        <div><label className="label">Location</label><input required className="input" value={f.location} onChange={set('location')} placeholder="City, or Remote" /></div>
        <div><label className="label">Employment type</label><select className="input" value={f.employmentType} onChange={set('employmentType')}>{['Full-time', 'Part-time', 'Contract', 'Internship'].map((c) => <option key={c}>{c}</option>)}</select></div>
        <div><label className="label">Work mode</label><select className="input" value={f.workMode} onChange={set('workMode')}>{['Onsite', 'Remote', 'Hybrid'].map((c) => <option key={c}>{c}</option>)}</select></div>
        <div><label className="label">Minimum salary (₹)</label><input type="number" className="input" value={f.salaryMin} onChange={set('salaryMin')} /></div>
        <div><label className="label">Maximum salary (₹)</label><input type="number" className="input" value={f.salaryMax} onChange={set('salaryMax')} /></div>
        <div><label className="label">Minimum experience (years)</label><input type="number" min="0" className="input" value={f.experienceMin} onChange={set('experienceMin')} /></div>
        <div><label className="label">Openings</label><input type="number" min="1" className="input" value={f.openings} onChange={set('openings')} /></div>
        <div><label className="label">Application deadline</label><input type="date" className="input" value={f.deadline} onChange={set('deadline')} /></div>
        <div className="sm:col-span-2"><label className="label">Required skills</label><TagInput value={f.skills} onChange={(skills) => setF({ ...f, skills })} placeholder="Type a skill and press Enter" /></div>
        <div className="sm:col-span-2"><label className="label">Description</label><textarea required rows={6} className="input" value={f.description} onChange={set('description')} /></div>
        <div className="sm:col-span-2"><label className="label">Responsibilities (one per line)</label><textarea rows={4} className="input" value={f.responsibilities} onChange={set('responsibilities')} /></div>
        <div className="sm:col-span-2"><label className="label">Qualifications (one per line)</label><textarea rows={4} className="input" value={f.qualifications} onChange={set('qualifications')} /></div>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" disabled={busy} onClick={() => submit('draft')} className="btn-outline">Save as draft</button>
        <button disabled={busy} className="btn-primary">{id ? 'Save & publish' : 'Publish job'}</button>
      </div>
    </form>
  );
}
