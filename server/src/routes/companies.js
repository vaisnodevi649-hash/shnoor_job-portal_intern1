// Company profiles, reviews and content reports.
const router = require('express').Router();
const mongoose = require('mongoose');
const Company = require('../models/Company');
const Job = require('../models/Job');
const Review = require('../models/Review');
const Report = require('../models/Report');
const { auth, requireRole } = require('../middleware/auth');
const { wrap } = require('../middleware/error');

const COMPANY_FIELDS = ['name', 'logo', 'description', 'location', 'website', 'industry', 'size', 'founded'];

async function ratings(ids) {
  const rows = await Review.aggregate([
    { $match: { company: { $in: ids } } },
    { $group: { _id: '$company', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  return Object.fromEntries(rows.map((r) => [String(r._id), { rating: Math.round(r.avg * 10) / 10, reviewCount: r.count }]));
}

router.get('/', wrap(async (req, res) => {
  const filter = req.query.q ? { name: new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') } : {};
  const companies = await Company.find(filter).sort({ name: 1 }).lean();
  const ids = companies.map((c) => c._id);
  const [jobCounts, rate] = await Promise.all([
    Job.aggregate([{ $match: { company: { $in: ids }, status: 'published' } }, { $group: { _id: '$company', n: { $sum: 1 } } }]),
    ratings(ids),
  ]);
  const jc = Object.fromEntries(jobCounts.map((j) => [String(j._id), j.n]));
  res.json(companies.map((c) => ({ ...c, openJobs: jc[String(c._id)] || 0, ...(rate[String(c._id)] || { rating: null, reviewCount: 0 }) })));
}));

router.get('/mine', auth, requireRole('recruiter'), wrap(async (req, res) => {
  res.json(await Company.findById(req.user.company));
}));

router.put('/mine', auth, requireRole('recruiter'), wrap(async (req, res) => {
  const company = await Company.findById(req.user.company);
  if (!company) return res.status(404).json({ message: 'Company not found' });
  for (const f of COMPANY_FIELDS) if (req.body[f] !== undefined) company[f] = req.body[f];
  await company.save();
  res.json(company);
}));

router.get('/:id', wrap(async (req, res) => {
  const company = await Company.findById(req.params.id).lean();
  if (!company) return res.status(404).json({ message: 'Company not found' });
  const [jobs, reviews, rate] = await Promise.all([
    Job.find({ company: company._id, status: 'published' }).sort({ publishedAt: -1 }),
    Review.find({ company: company._id }).sort({ createdAt: -1 }).populate('user', 'name'),
    ratings([new mongoose.Types.ObjectId(String(company._id))]),
  ]);
  res.json({ company, jobs, reviews, ...(rate[String(company._id)] || { rating: null, reviewCount: 0 }) });
}));

// One review per user per company; posting again updates it.
router.post('/:id/reviews', auth, requireRole('seeker'), wrap(async (req, res) => {
  const { rating, title, comment, interviewExperience } = req.body;
  const r = Number(rating);
  if (!(r >= 1 && r <= 5)) return res.status(400).json({ message: 'Rating must be 1 to 5' });
  if (!(await Company.exists({ _id: req.params.id }))) return res.status(404).json({ message: 'Company not found' });
  const review = await Review.findOneAndUpdate(
    { company: req.params.id, user: req.user._id },
    { rating: r, title, comment, interviewExperience: interviewExperience || undefined },
    { upsert: true, new: true, runValidators: true }
  );
  res.status(201).json(review);
}));

router.delete('/reviews/:rid', auth, wrap(async (req, res) => {
  const filter = { _id: req.params.rid };
  if (req.user.role !== 'admin') filter.user = req.user._id;
  const r = await Review.findOneAndDelete(filter);
  if (!r) return res.status(404).json({ message: 'Review not found' });
  res.json({ message: 'Review deleted' });
}));

router.post('/reports', auth, wrap(async (req, res) => {
  const { targetType, targetId, reason } = req.body;
  if (!reason) return res.status(400).json({ message: 'Tell us what is wrong' });
  const report = await Report.create({ reporter: req.user._id, targetType, targetId, reason });
  res.status(201).json(report);
}));

module.exports = router;
