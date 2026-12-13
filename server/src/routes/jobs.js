const router = require('express').Router();
const Job = require('../models/Job');
const Company = require('../models/Company');
const User = require('../models/User');
const Application = require('../models/Application');
const { auth, optionalAuth, requireRole } = require('../middleware/auth');
const { wrap } = require('../middleware/error');
const { matchJob, skillGap, norm } = require('../services/matcher');
const { loadCandidate } = require('../services/candidate');
const { notifyMany } = require('../services/notify');

const escape = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const list = (v) => (v ? String(v).split(',').map((s) => s.trim()).filter(Boolean) : []);

const JOB_FIELDS = ['title', 'category', 'description', 'responsibilities', 'qualifications', 'skills', 'salaryMin',
  'salaryMax', 'currency', 'experienceMin', 'employmentType', 'workMode', 'location', 'openings', 'deadline', 'status'];

function pick(body) {
  const out = {};
  for (const f of JOB_FIELDS) if (body[f] !== undefined) out[f] = body[f];
  if (Array.isArray(out.skills)) out.skills = [...new Set(out.skills.map(norm).filter(Boolean))];
  return out;
}

async function canEdit(user, job) {
  return user.role === 'admin' || String(job.recruiter) === String(user._id);
}

// Tell seekers about a newly published job if it matches their skills or preferred category.
async function announce(job) {
  const seekers = await User.find({
    role: 'seeker', isActive: true,
    $or: [{ skills: { $in: job.skills || [] } }, { 'preferences.categories': job.category }],
  }).select('_id').limit(500);
  const company = await Company.findById(job.company).select('name');
  await notifyMany(seekers.map((s) => s._id), 'job', `New job that fits you: ${job.title} at ${company ? company.name : 'a company'}`, `/jobs/${job._id}`);
}

// ---- Search ----
router.get('/', optionalAuth, wrap(async (req, res) => {
  const { q, category, location, company, skills, salaryMin, salaryMax, experience, type, workMode, posted, sort = 'newest' } = req.query;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Number(req.query.limit) || 12);
  const filter = { status: 'published' };
  const and = [];

  if (q) {
    const re = new RegExp(escape(q), 'i');
    const companies = await Company.find({ name: re }).select('_id');
    and.push({ $or: [{ title: re }, { description: re }, { skills: re }, { location: re }, { company: { $in: companies.map((c) => c._id) } }] });
  }
  if (company) {
    const companies = await Company.find({ name: new RegExp(escape(company), 'i') }).select('_id');
    filter.company = { $in: companies.map((c) => c._id) };
  }
  if (list(category).length) filter.category = { $in: list(category) };
  if (location) and.push({ location: new RegExp(escape(location), 'i') });
  if (list(skills).length) filter.skills = { $all: list(skills).map(norm) };
  if (salaryMin) and.push({ $or: [{ salaryMax: { $gte: Number(salaryMin) } }, { salaryMin: { $gte: Number(salaryMin) } }] });
  if (salaryMax) filter.salaryMin = { $lte: Number(salaryMax) };
  if (experience !== undefined && experience !== '') filter.experienceMin = { $lte: Number(experience) };
  if (list(type).length) filter.employmentType = { $in: list(type) };
  if (list(workMode).length) filter.workMode = { $in: list(workMode) };
  if (posted) filter.publishedAt = { $gte: new Date(Date.now() - Number(posted) * 864e5) };
  if (and.length) filter.$and = and;

  const sorts = { newest: { publishedAt: -1 }, salary: { salaryMax: -1 }, oldest: { publishedAt: 1 } };
  let [jobs, total] = await Promise.all([
    Job.find(filter).sort(sorts[sort] || sorts.newest).skip((page - 1) * limit).limit(limit).populate('company', 'name logo location'),
    Job.countDocuments(filter),
  ]);

  let results = jobs.map((j) => ({ ...j.toObject() }));
  if (req.user && req.user.role === 'seeker') {
    const { candidate } = await loadCandidate(req.user._id);
    results = results.map((j) => ({ ...j, matchScore: matchJob(candidate, j).score }));
    if (sort === 'match') results.sort((a, b) => b.matchScore - a.matchScore);
  }
  res.json({ jobs: results, total, page, pages: Math.ceil(total / limit) });
}));

router.get('/categories', wrap(async (req, res) => {
  const counts = await Job.aggregate([{ $match: { status: 'published' } }, { $group: { _id: '$category', count: { $sum: 1 } } }]);
  const map = Object.fromEntries(counts.map((c) => [c._id, c.count]));
  res.json(Job.CATEGORIES.map((name) => ({ name, count: map[name] || 0 })));
}));

router.get('/meta', (req, res) => res.json({ categories: Job.CATEGORIES, employmentTypes: Job.EMPLOYMENT_TYPES, workModes: Job.WORK_MODES }));

// Recruiter's own postings with application counts.
router.get('/mine', auth, requireRole('recruiter'), wrap(async (req, res) => {
  const jobs = await Job.find({ recruiter: req.user._id }).sort({ createdAt: -1 }).lean();
  const counts = await Application.aggregate([
    { $match: { job: { $in: jobs.map((j) => j._id) } } },
    { $group: { _id: '$job', total: { $sum: 1 }, shortlisted: { $sum: { $cond: [{ $in: ['$status', ['Shortlisted', 'Interview', 'Selected']] }, 1, 0] } } } },
  ]);
  const map = Object.fromEntries(counts.map((c) => [String(c._id), c]));
  res.json(jobs.map((j) => ({ ...j, applications: map[String(j._id)]?.total || 0, shortlisted: map[String(j._id)]?.shortlisted || 0 })));
}));

router.get('/:id', optionalAuth, wrap(async (req, res) => {
  const job = await Job.findById(req.params.id).populate('company').populate('recruiter', 'name');
  if (!job) return res.status(404).json({ message: 'Job not found' });
  const owner = req.user && (req.user.role === 'admin' || String(job.recruiter._id) === String(req.user._id));
  if (job.status !== 'published' && !owner) return res.status(404).json({ message: 'This job is not available' });
  if (!owner) await Job.updateOne({ _id: job._id }, { $inc: { views: 1 } });

  const out = { job };
  if (req.user && req.user.role === 'seeker') {
    const { user, candidate } = await loadCandidate(req.user._id);
    out.match = matchJob(candidate, job);
    out.gap = skillGap(candidate, job);
    out.saved = user.savedJobs.some((j) => String(j) === String(job._id));
    out.application = await Application.findOne({ job: job._id, seeker: user._id }).select('status createdAt');
  }
  const similar = await Job.find({ _id: { $ne: job._id }, status: 'published', category: job.category }).limit(4).populate('company', 'name logo');
  out.similar = similar;
  res.json(out);
}));

router.post('/', auth, requireRole('recruiter'), wrap(async (req, res) => {
  if (!req.user.company) return res.status(400).json({ message: 'Set up your company profile first' });
  const data = pick(req.body);
  const job = await Job.create({ ...data, company: req.user.company, recruiter: req.user._id, publishedAt: data.status === 'draft' ? null : new Date() });
  if (job.status === 'published') announce(job).catch(console.error);
  res.status(201).json(job);
}));

router.put('/:id', auth, requireRole('recruiter', 'admin'), wrap(async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job) return res.status(404).json({ message: 'Job not found' });
  if (!(await canEdit(req.user, job))) return res.status(403).json({ message: 'You can only edit your own jobs' });
  const wasPublished = job.status === 'published';
  Object.assign(job, pick(req.body));
  if (job.status === 'published' && !job.publishedAt) job.publishedAt = new Date();
  await job.save();
  if (!wasPublished && job.status === 'published') announce(job).catch(console.error);
  res.json(job);
}));

router.patch('/:id/status', auth, requireRole('recruiter', 'admin'), wrap(async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job) return res.status(404).json({ message: 'Job not found' });
  if (!(await canEdit(req.user, job))) return res.status(403).json({ message: 'You can only change your own jobs' });
  if (!['draft', 'published', 'closed'].includes(req.body.status)) return res.status(400).json({ message: 'Invalid status' });
  const wasPublished = job.status === 'published';
  job.status = req.body.status;
  if (job.status === 'published' && !job.publishedAt) job.publishedAt = new Date();
  await job.save();
  if (!wasPublished && job.status === 'published') announce(job).catch(console.error);
  res.json(job);
}));

router.delete('/:id', auth, requireRole('recruiter', 'admin'), wrap(async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job) return res.status(404).json({ message: 'Job not found' });
  if (!(await canEdit(req.user, job))) return res.status(403).json({ message: 'You can only delete your own jobs' });
  await Promise.all([job.deleteOne(), Application.deleteMany({ job: job._id }), User.updateMany({}, { $pull: { savedJobs: job._id } })]);
  res.json({ message: 'Job deleted' });
}));

// Applicants for one job, ranked by match score.
router.get('/:id/applicants', auth, requireRole('recruiter', 'admin'), wrap(async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job) return res.status(404).json({ message: 'Job not found' });
  if (!(await canEdit(req.user, job))) return res.status(403).json({ message: 'Not your job' });
  const filter = { job: job._id };
  if (req.query.status) filter.status = req.query.status;
  const apps = await Application.find(filter).populate('seeker', 'name email headline location skills experienceYears avatar').sort({ matchScore: -1 });
  res.json({ job, applications: apps });
}));

module.exports = router;
