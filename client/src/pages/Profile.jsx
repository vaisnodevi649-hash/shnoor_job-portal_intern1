import { useEffect, useState } from 'react';
import api, { errMsg } from '../api';
import { Spinner, TagInput } from '../components/ui';
import { useApp } from '../context';

const CATEGORIES = ['Software Development', 'Marketing', 'Finance', 'HR', 'Design', 'Data Science'];

// Editable list of small records, e.g. education entries.
function ListEditor({ title, items, onChange, fields, empty }) {
  const update = (i, k, v) => onChange(items.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <div className="card">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">{title}</h2>
        <button type="button" onClick={() => onChange([...items, {}])} className="btn-outline btn-sm">+ Add</button>
      </div>
      {items.length === 0 && <p className="muted">{empty}</p>}
      <div className="space-y-4">
        {items.map((item, i) => (
          <div key={i} className="grid gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-2 dark:border-slate-800">
            {fields.map(([k, label, type = 'text', wide]) => (
              <div key={k} className={wide ? 'sm:col-span-2' : ''}>
                <label className="label text-xs">{label}</label>
                {type === 'textarea'
                  ? <textarea rows={2} className="input" value={item[k] || ''} onChange={(e) => update(i, k, e.target.value)} />
                  : <input type={type} className="input" value={item[k] ?? ''} onChange={(e) => update(i, k, type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)} />}
              </div>
            ))}
            <div className="sm:col-span-2"><button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} className="text-xs text-rose-500 hover:underline">Remove</button></div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Profile() {
  const { setUser, notify } = useApp();
  const [p, setP] = useState(null);
  const [completion, setCompletion] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/users/me').then((r) => { setP({ preferences: {}, ...r.data.user }); setCompletion(r.data.completion); });
  }, []);
  if (!p) return <Spinner />;

  const set = (k) => (e) => setP({ ...p, [k]: e.target.value });
  const pref = (k, v) => setP({ ...p, preferences: { ...p.preferences, [k]: v } });
  const togglePref = (k, v) => {
    const cur = p.preferences[k] || [];
    pref(k, cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]);
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.put('/users/me', p);
      setUser(data.user);
      setCompletion(data.completion);
      notify('Profile saved');
    } catch (err) {
      notify(errMsg(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Your profile</h1>
          <p className="muted">Profile {completion.percent}% complete. Recruiters see this when you apply.</p>
        </div>
        <button disabled={busy} className="btn-primary">{busy ? 'Saving…' : 'Save profile'}</button>
      </div>

      <div className="card grid gap-4 sm:grid-cols-2">
        <div><label className="label">Full name</label><input className="input" value={p.name || ''} onChange={set('name')} /></div>
        <div><label className="label">Headline</label><input className="input" placeholder="e.g. Frontend developer" value={p.headline || ''} onChange={set('headline')} /></div>
        <div><label className="label">Phone</label><input className="input" value={p.phone || ''} onChange={set('phone')} /></div>
        <div><label className="label">Location</label><input className="input" value={p.location || ''} onChange={set('location')} /></div>
        <div><label className="label">Years of experience</label><input type="number" min="0" className="input" value={p.experienceYears ?? 0} onChange={(e) => setP({ ...p, experienceYears: Number(e.target.value) })} /></div>
        <div><label className="label">Email</label><input className="input opacity-60" value={p.email} disabled /></div>
        <div className="sm:col-span-2"><label className="label">About you</label><textarea rows={3} className="input" value={p.bio || ''} onChange={set('bio')} /></div>
        <div className="sm:col-span-2">
          <label className="label">Skills</label>
          <TagInput value={p.skills || []} onChange={(skills) => setP({ ...p, skills })} placeholder="Type a skill and press Enter" />
          <p className="muted mt-1 text-xs">Job matching uses these skills.</p>
        </div>
      </div>

      <ListEditor title="Education" items={p.education || []} onChange={(education) => setP({ ...p, education })} empty="Add your degree or school."
        fields={[['school', 'School / College', 'text', true], ['degree', 'Degree'], ['field', 'Field of study'], ['startYear', 'Start year', 'number'], ['endYear', 'End year', 'number']]} />
      <ListEditor title="Experience" items={p.experience || []} onChange={(experience) => setP({ ...p, experience })} empty="Add jobs or internships."
        fields={[['title', 'Job title'], ['company', 'Company'], ['startDate', 'Start (e.g. 2023-06)'], ['endDate', 'End (or Present)'], ['description', 'What you did', 'textarea', true]]} />
      <ListEditor title="Certifications" items={p.certifications || []} onChange={(certifications) => setP({ ...p, certifications })} empty="Add courses or certificates."
        fields={[['name', 'Name'], ['issuer', 'Issued by'], ['year', 'Year', 'number'], ['url', 'Link']]} />
      <ListEditor title="Portfolio & links" items={p.portfolio || []} onChange={(portfolio) => setP({ ...p, portfolio })} empty="Add GitHub, LinkedIn, Behance or a personal site."
        fields={[['label', 'Label (e.g. GitHub)'], ['url', 'URL']]} />

      <div className="card space-y-4">
        <h2 className="font-semibold">Job preferences</h2>
        <p className="muted -mt-2">Used to rank recommendations.</p>
        {[['categories', 'Categories', CATEGORIES], ['employmentTypes', 'Employment type', ['Full-time', 'Part-time', 'Contract', 'Internship']], ['workModes', 'Work mode', ['Remote', 'Onsite', 'Hybrid']]].map(([k, label, opts]) => (
          <div key={k}>
            <p className="label">{label}</p>
            <div className="flex flex-wrap gap-2">
              {opts.map((o) => {
                const on = (p.preferences[k] || []).includes(o);
                return <button type="button" key={o} onClick={() => togglePref(k, o)} className={`rounded-full border px-3 py-1 text-sm ${on ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300' : 'border-slate-300 dark:border-slate-700'}`}>{o}</button>;
              })}
            </div>
          </div>
        ))}
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">Preferred locations</label><TagInput value={p.preferences.locations || []} onChange={(v) => pref('locations', v)} placeholder="City + Enter" /></div>
          <div><label className="label">Minimum yearly salary (₹)</label><input type="number" className="input" value={p.preferences.minSalary || ''} onChange={(e) => pref('minSalary', Number(e.target.value) || undefined)} /></div>
        </div>
      </div>

      <div className="flex justify-end"><button disabled={busy} className="btn-primary">{busy ? 'Saving…' : 'Save profile'}</button></div>
    </form>
  );
}
