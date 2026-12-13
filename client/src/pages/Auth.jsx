import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../api';
import { useApp } from '../context';

const HOME = { seeker: '/dashboard', recruiter: '/recruiter', admin: '/admin' };

function Shell({ title, children, footer }) {
  return (
    <div className="mx-auto max-w-md py-8">
      <div className="card">
        <h1 className="mb-6 text-2xl font-bold">{title}</h1>
        {children}
      </div>
      {footer && <p className="muted mt-4 text-center">{footer}</p>}
    </div>
  );
}

export function Login() {
  const { login } = useApp();
  const nav = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/auth/login', form);
      login(data.token, data.user);
      nav(HOME[data.user.role]);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell title="Welcome back" footer={<>New here? <Link to="/register" className="link">Create an account</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-300">{error}</p>}
        <div><label className="label">Email</label><input type="email" required className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
        <div><label className="label">Password</label><input type="password" required className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
        <div className="text-right"><Link to="/forgot-password" className="link text-sm">Forgot password?</Link></div>
        <button disabled={busy} className="btn-primary w-full">{busy ? 'Signing in…' : 'Log in'}</button>
      </form>
    </Shell>
  );
}

export function Register() {
  const { login } = useApp();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: params.get('role') === 'recruiter' ? 'recruiter' : 'seeker', companyName: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/auth/register', form);
      login(data.token, data.user);
      nav(data.user.role === 'recruiter' ? '/recruiter/company' : '/profile');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell title="Create your account" footer={<>Already have an account? <Link to="/login" className="link">Log in</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {[['seeker', "I'm looking for a job"], ['recruiter', "I'm hiring"]].map(([r, label]) => (
            <button type="button" key={r} onClick={() => setForm({ ...form, role: r })}
              className={`rounded-lg border p-3 text-sm font-medium ${form.role === r ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300' : 'border-slate-300 dark:border-slate-700'}`}>{label}</button>
          ))}
        </div>
        {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-300">{error}</p>}
        <div><label className="label">Full name</label><input required className="input" value={form.name} onChange={set('name')} /></div>
        <div><label className="label">Email</label><input type="email" required className="input" value={form.email} onChange={set('email')} /></div>
        <div><label className="label">Password</label><input type="password" required minLength={6} className="input" value={form.password} onChange={set('password')} /><p className="muted mt-1 text-xs">At least 6 characters</p></div>
        {form.role === 'recruiter' && <div><label className="label">Company name</label><input required className="input" value={form.companyName} onChange={set('companyName')} /></div>}
        <button disabled={busy} className="btn-primary w-full">{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
    </Shell>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setResult(data);
    } catch (err) {
      setResult({ message: errMsg(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell title="Reset your password" footer={<Link to="/login" className="link">Back to log in</Link>}>
      {result ? (
        <div className="space-y-3">
          <p>{result.message}</p>
          {result.resetLink && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm dark:bg-amber-950">
              Demo mode: email is not set up, so here is your link: <Link to={result.resetLink} className="link font-medium">Reset password</Link>
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <p className="muted">Enter your account email and we'll send you a link to set a new password.</p>
          <input type="email" required className="input" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button disabled={busy} className="btn-primary w-full">Send reset link</button>
        </form>
      )}
    </Shell>
  );
}

export function ResetPassword() {
  const { token } = useParams();
  const nav = useNavigate();
  const { notify } = useApp();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post(`/auth/reset-password/${token}`, { password });
      notify(data.message);
      nav('/login');
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <Shell title="Choose a new password">
      <form onSubmit={submit} className="space-y-4">
        {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        <input type="password" required minLength={6} className="input" placeholder="New password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="btn-primary w-full">Update password</button>
      </form>
    </Shell>
  );
}
