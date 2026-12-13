// Admin panel and recruiter analytics.
const router = require('express').Router();
const User = require('../models/User');
const Job = require('../models/Job');
const Company = require('../models/Company');
const Application = require('../models/Application');
const Review = require('../models/Review');
const Report = require('../models/Report');
const Interview = require('../models/Interview');
const { auth, requireRole } = require('../middleware/auth');
const { wrap } = require('../middleware/error');

router.use(auth);

function lastDays(n) {
  const days = [];
  for (let i = n - 1; i >= 0; i--) days.push(new Date(Date.now() - i * 864e5).toISOString().slice(0, 10));
  return days;
}

async function perDay(Model, match, n = 14) {
  const since = new Date(Date.now() - n * 864e5);
  const rows = await Model.aggregate([
    { $match: { ...match, createdAt: { $gte: since } } },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
  ]);
  const map = Object.fromEntries(rows.map((r) => [r._id, r.count]));
  return lastDays(n).map((d) => ({ date: d.slice(5), count: map[d] || 0 }));
}

// ---- Recruiter analytics ----
router.get('/analytics', requireRole('recruiter'), wrap(async (req, res) => {
  const me = req.user._id;
  const jobs = await Job.find({ recruiter: me }).select('title status views').lean();
  const [byStatus, byJob, timeline, interviews] = await Promise.all([
    Application.aggregate([{ $match: { recruiter: me } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Application.aggregate([{ $match: { recruiter: me } }, { $group: {
      _id: '$job', applications: { $sum: 1 },
      shortlisted: { $sum: { $cond: [{ $in: ['$status', ['Shortlisted', 'Interview', 'Selected']] }, 1, 0] } },
      hired: { $sum: { $cond: [{ $eq: ['$status', 'Selected'] }, 1, 0] } },
    } }]),
    perDay(Application, { recruiter: me }),
    Interview.countDocuments({ recruiter: me, status: 'Scheduled' }),
  ]);
  const statusMap = Object.fromEntries(byStatus.map((s) => [s._id, s.count]));
  const jobMap = Object.fromEntries(byJob.map((j) => [String(j._id), j]));
  const total = byStatus.reduce((s, x) => s + x.count, 0);
  res.json({
    totals: {
      jobs: jobs.length,
      activeJobs: jobs.filter((j) => j.status === 'published').length,
      applications: total,
      shortlisted: (statusMap.Shortlisted || 0) + (statusMap.Interview || 0) + (statusMap.Selected || 0),
      hired: statusMap.Selected || 0,
      upcomingInterviews: interviews,
    },
    byStatus: Application.STATUSES.map((s) => ({ status: s, count: statusMap[s] || 0 })),
    timeline,
    jobPerformance: jobs.map((j) => {
      const m = jobMap[String(j._id)] || {};
      const apps = m.applications || 0;
      return { id: j._id, title: j.title, status: j.status, views: j.views || 0, applications: apps, shortlisted: m.shortlisted || 0, hired: m.hired || 0, conversion: j.views ? Math.round((apps / j.views) * 100) : 0 };
    }),
  });
}));

// ---- Admin ----
const admin = requireRole('admin');
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

router.get('/stats', admin, wrap(async (req, res) => {
  const [seekers, recruiters, companies, jobs, activeJobs, applications, openReports, signups, newApps] = await Promise.all([
    User.countDocuments({ role: 'seeker' }), User.countDocuments({ role: 'recruiter' }), Company.countDocuments(),
    Job.countDocuments(), Job.countDocuments({ status: 'published' }), Application.countDocuments(),
    Report.countDocuments({ status: 'open' }), perDay(User, {}), perDay(Application, {}),
  ]);
  const byCategory = await Job.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]);
  const [recentUsers, recentJobs] = await Promise.all([
    User.find().sort({ createdAt: -1 }).limit(5).select('name role createdAt'),
    Job.find().sort({ createdAt: -1 }).limit(5).select('title status createdAt').populate('company', 'name'),
  ]);
  res.json({
    totals: { seekers, recruiters, companies, jobs, activeJobs, applications, openReports },
    signups, applications: newApps,
    byCategory: byCategory.map((c) => ({ category: c._id, count: c.count })),
    recentUsers, recentJobs,
  });
}));

router.get('/users', admin, wrap(async (req, res) => {
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.q) filter.$or = [{ name: new RegExp(esc(req.query.q), 'i') }, { email: new RegExp(esc(req.query.q), 'i') }];
  res.json(await User.find(filter).sort({ createdAt: -1 }).limit(200).select('name email role isActive createdAt').populate('company', 'name'));
}));

router.patch('/users/:id', admin, wrap(async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) return res.status(400).json({ message: 'You cannot change your own account here' });
  const update = {};
  if (typeof req.body.isActive === 'boolean') update.isActive = req.body.isActive;
  if (['seeker', 'recruiter', 'admin'].includes(req.body.role)) update.role = req.body.role;
  const u = await User.findByIdAndUpdate(req.params.id, update, { new: true }).select('name email role isActive');
  if (!u) return res.status(404).json({ message: 'User not found' });
  res.json(u);
}));

router.delete('/users/:id', admin, wrap(async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) return res.status(400).json({ message: 'You cannot delete yourself' });
  const u = await User.findByIdAndDelete(req.params.id);
  if (!u) return res.status(404).json({ message: 'User not found' });
  await Promise.all([Application.deleteMany({ seeker: u._id }), Review.deleteMany({ user: u._id })]);
  res.json({ message: 'User deleted' });
}));

router.get('/jobs', admin, wrap(async (req, res) => {
  const filter = req.query.q ? { title: new RegExp(esc(req.query.q), 'i') } : {};
  if (req.query.status) filter.status = req.query.status;
  res.json(await Job.find(filter).sort({ createdAt: -1 }).limit(200).select('title status category createdAt views').populate('company', 'name').populate('recruiter', 'name'));
}));

router.get('/applications', admin, wrap(async (req, res) => {
  const filter = req.query.status ? { status: req.query.status } : {};
  res.json(await Application.find(filter).sort({ createdAt: -1 }).limit(200).populate('job', 'title').populate('seeker', 'name email'));
}));

router.get('/reports', admin, wrap(async (req, res) => {
  const reports = await Report.find().sort({ status: 1, createdAt: -1 }).limit(200).populate('reporter', 'name email').lean();
  // Attach a short preview of what was reported.
  const lookups = { job: [Job, 'title'], review: [Review, 'comment'], company: [Company, 'name'], user: [User, 'name'] };
  for (const r of reports) {
    const [Model, field] = lookups[r.targetType];
    const t = await Model.findById(r.targetId).select(field).lean();
    r.preview = t ? t[field] : '(already removed)';
  }
  res.json(reports);
}));

// status: resolved | dismissed. removeContent: true deletes what was reported.
router.patch('/reports/:id', admin, wrap(async (req, res) => {
  const report = await Report.findById(req.params.id);
  if (!report) return res.status(404).json({ message: 'Report not found' });
  if (req.body.removeContent) {
    const models = { job: Job, review: Review, company: Company };
    if (report.targetType === 'user') await User.findByIdAndUpdate(report.targetId, { isActive: false });
    else await models[report.targetType].findByIdAndDelete(report.targetId);
  }
  report.status = req.body.status || 'resolved';
  await report.save();
  res.json(report);
}));

module.exports = router;
