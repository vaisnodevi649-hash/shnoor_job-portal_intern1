import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api';
import { Spinner, Badge, Empty, Modal } from '../components/ui';
import { useApp } from '../context';

export function InterviewForm({ initial = {}, onSubmit, onClose, title }) {
  const [f, setF] = useState({ date: '', time: '', durationMins: 30, mode: 'Video', meetingLink: '', location: '', notes: '', ...initial });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onSubmit(f); }} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Date</label><input type="date" required className="input" value={f.date} onChange={set('date')} /></div>
          <div><label className="label">Time</label><input type="time" required className="input" value={f.time} onChange={set('time')} /></div>
          <div><label className="label">Duration (mins)</label><input type="number" className="input" value={f.durationMins} onChange={set('durationMins')} /></div>
          <div><label className="label">Mode</label><select className="input" value={f.mode} onChange={set('mode')}><option>Video</option><option>Phone</option><option>In-person</option></select></div>
        </div>
        {f.mode === 'Video' && <div><label className="label">Meeting link</label><input className="input" placeholder="https://meet.google.com/…" value={f.meetingLink} onChange={set('meetingLink')} /></div>}
        {f.mode === 'In-person' && <div><label className="label">Address</label><input className="input" value={f.location} onChange={set('location')} /></div>}
        <div><label className="label">Notes for the candidate</label><textarea rows={3} className="input" value={f.notes} onChange={set('notes')} /></div>
        <button className="btn-primary w-full">Save</button>
      </form>
    </Modal>
  );
}

export default function Interviews() {
  const { user, notify } = useApp();
  const [list, setList] = useState(null);
  const [editing, setEditing] = useState(null);
  const recruiter = user.role === 'recruiter';

  const load = () => api.get('/applications/interviews').then((r) => setList(r.data));
  useEffect(() => { load(); }, []);

  const update = async (id, body, msg) => {
    try {
      await api.put(`/applications/interviews/${id}`, body);
      notify(msg);
      setEditing(null);
      load();
    } catch (e) {
      notify(errMsg(e), 'error');
    }
  };

  if (!list) return <Spinner />;
  const upcoming = list.filter((i) => i.status === 'Scheduled');
  const past = list.filter((i) => i.status !== 'Scheduled');

  const Row = ({ i }) => {
    const other = recruiter ? i.seeker : i.recruiter;
    return (
      <div className="card flex flex-wrap items-center gap-4">
        <div className="w-20 border-l-4 border-indigo-600 bg-indigo-50 p-2 text-center dark:bg-indigo-950">
          <p className="text-xs uppercase text-indigo-600">{new Date(i.date).toLocaleDateString(undefined, { month: 'short' })}</p>
          <p className="text-2xl font-bold text-indigo-700 dark:text-indigo-300">{new Date(i.date).getDate()}</p>
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{i.job?.title}</p>
          <p className="muted">{recruiter ? 'Candidate' : 'Recruiter'}: {other?.name} · {i.time} · {i.durationMins} min · {i.mode}</p>
          {i.meetingLink && <a href={i.meetingLink} target="_blank" rel="noreferrer" className="link text-sm">{i.meetingLink}</a>}
          {i.location && <p className="text-sm"><b>Location:</b> {i.location}</p>}
          {i.notes && <p className="muted mt-1">{i.notes}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge status={i.status} />
          {other && <Link to={`/messages/${other._id}`} className="btn-outline btn-sm">Message</Link>}
          {recruiter && i.status === 'Scheduled' && (
            <>
              <button onClick={() => setEditing(i)} className="btn-outline btn-sm">Reschedule</button>
              <button onClick={() => update(i._id, { status: 'Completed' }, 'Marked as completed')} className="btn-outline btn-sm">Done</button>
              <button onClick={() => confirm('Cancel this interview?') && update(i._id, { status: 'Cancelled' }, 'Interview cancelled')} className="btn-sm btn text-rose-500">Cancel</button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold">Interviews</h1>
      <section className="space-y-3">
        <h2 className="font-semibold">Upcoming</h2>
        {upcoming.length === 0 ? <Empty title="No upcoming interviews" /> : upcoming.map((i) => <Row key={i._id} i={i} />)}
      </section>
      {past.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">Past & cancelled</h2>
          {past.map((i) => <Row key={i._id} i={i} />)}
        </section>
      )}
      {editing && <InterviewForm title="Reschedule interview" initial={editing} onClose={() => setEditing(null)} onSubmit={(f) => update(editing._id, f, 'Interview updated')} />}
    </div>
  );
}
