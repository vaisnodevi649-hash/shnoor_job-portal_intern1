import { Routes, Route, Navigate } from 'react-router-dom';
import { useApp } from './context';
import Layout from './components/Layout';
import { Spinner } from './components/ui';
import Home from './pages/Home';
import { Login, Register, ForgotPassword, ResetPassword } from './pages/Auth';
import Jobs from './pages/Jobs';
import JobDetail from './pages/JobDetail';
import { Companies, CompanyDetail } from './pages/Companies';
import Dashboard from './pages/Dashboard';
import Profile from './pages/Profile';
import Resumes from './pages/Resumes';
import Interviews from './pages/Interviews';
import Messages from './pages/Messages';
import { RecruiterDashboard, CompanyEdit } from './pages/Recruiter';
import JobForm from './pages/JobForm';
import { Applicants, Candidates } from './pages/Applicants';
import Admin from './pages/Admin';

function Protected({ roles, children }) {
  const { user, loading } = useApp();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const seeker = (el) => <Protected roles={['seeker']}>{el}</Protected>;
  const recruiter = (el) => <Protected roles={['recruiter']}>{el}</Protected>;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/jobs/:id" element={<JobDetail />} />
        <Route path="/companies" element={<Companies />} />
        <Route path="/companies/:id" element={<CompanyDetail />} />

        <Route path="/dashboard" element={seeker(<Dashboard />)} />
        <Route path="/profile" element={seeker(<Profile />)} />
        <Route path="/resumes" element={seeker(<Resumes />)} />

        <Route path="/interviews" element={<Protected roles={['seeker', 'recruiter']}><Interviews /></Protected>} />
        <Route path="/messages/:userId?" element={<Protected><Messages /></Protected>} />

        <Route path="/recruiter" element={recruiter(<RecruiterDashboard />)} />
        <Route path="/recruiter/company" element={recruiter(<CompanyEdit />)} />
        <Route path="/recruiter/jobs/new" element={recruiter(<JobForm />)} />
        <Route path="/recruiter/jobs/:id/edit" element={recruiter(<JobForm />)} />
        <Route path="/recruiter/jobs/:id/applicants" element={recruiter(<Applicants />)} />
        <Route path="/recruiter/candidates" element={recruiter(<Candidates />)} />

        <Route path="/admin" element={<Protected roles={['admin']}><Admin /></Protected>} />
        <Route path="*" element={<div className="py-20 text-center"><h1 className="text-2xl font-bold">Page not found</h1></div>} />
      </Route>
    </Routes>
  );
}
