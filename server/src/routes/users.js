const router = require('express').Router();
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const User = require('../models/User');
const Job = require('../models/Job');
const Application = require('../models/Application');
const Interview = require('../models/Interview');
const { auth, requireRole } = require('../middleware/auth');
const { wrap } = require('../middleware/error');
const { extractText } = require('../services/resumeParser');
const { analyzeResume, matchJob, norm } = require('../services/matcher');
const { loadCandidate, profileCompletion } = require('../services/candidate');

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED = {
  'application/pdf': '.pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
};
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, crypto.randomBytes(16).toString('hex') + ALLOWED[file.mimetype]),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED[file.mimetype]) return cb(null, true);
    const err = new Error('Only PDF and DOCX files are allowed');
    err.status = 400;
    cb(err);
  },
});

const PROFILE_FIELDS = ['name', 'phone', 'location', 'headline', 'bio', 'avatar', 'experienceYears', 'skills',
  'education', 'experience', 'certifications', 'portfolio', 'preferences'];

router.get('/me', auth, (req, res) => {
  const user = req.user.toSafe();
  res.json({ user, completion: profileCompletion(user) });
});

router.put('/me', auth, wrap(async (req, res) => {
  for (const f of PROFILE_FIELDS) if (req.body[f] !== undefined) req.user[f] = req.body[f];
  if (Array.isArray(req.body.skills)) req.user.skills = [...new Set(req.body.skills.map(norm).filter(Boolean))];
  await req.user.save();
  const user = req.user.toSafe();
  res.json({ user, completion: profileCompletion(user) });
}));

// ---- Resumes ----
router.get('/me/resumes', auth, requireRole('seeker'), (req, res) => res.json(req.user.toSafe().resumes));

router.post('/me/resumes', auth, requireRole('seeker'), upload.single('resume'), wrap(async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Choose a PDF or DOCX file' });
  const user = await User.findById(req.user._id).select('+resumes.text');
  if (user.resumes.length >= 5) {
    fs.unlink(req.file.path, () => {});
    return res.status(400).json({ message: 'You can keep up to 5 resumes. Delete one first.' });
  }
  const text = await extractText(req.file.path, req.file.mimetype);
  const isPrimary = user.resumes.length === 0;
  user.resumes.push({ filename: req.file.filename, originalName: req.file.originalname, mimetype: req.file.mimetype, size: req.file.size, text, isPrimary });
  await user.save();
  const saved = user.resumes[user.resumes.length - 1];
  res.status(201).json({ resume: { ...saved.toObject(), text: undefined }, analysis: analyzeResume(text) });
}));

router.put('/me/resumes/:rid', auth, requireRole('seeker'), upload.single('resume'), wrap(async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Choose a PDF or DOCX file' });
  const user = await User.findById(req.user._id).select('+resumes.text');
  const r = user.resumes.id(req.params.rid);
  if (!r) return res.status(404).json({ message: 'Resume not found' });
  fs.unlink(path.join(UPLOAD_DIR, r.filename), () => {});
  const text = await extractText(req.file.path, req.file.mimetype);
  Object.assign(r, { filename: req.file.filename, originalName: req.file.originalname, mimetype: req.file.mimetype, size: req.file.size, text, uploadedAt: new Date() });
  await user.save();
  res.json({ resume: { ...r.toObject(), text: undefined }, analysis: analyzeResume(text) });
}));

router.patch('/me/resumes/:rid/primary', auth, requireRole('seeker'), wrap(async (req, res) => {
  const r = req.user.resumes.id(req.params.rid);
  if (!r) return res.status(404).json({ message: 'Resume not found' });
  req.user.resumes.forEach((x) => { x.isPrimary = String(x._id) === req.params.rid; });
  await req.user.save();
  res.json(req.user.toSafe().resumes);
}));

router.delete('/me/resumes/:rid', auth, requireRole('seeker'), wrap(async (req, res) => {
  const r = req.user.resumes.id(req.params.rid);
  if (!r) return res.status(404).json({ message: 'Resume not found' });
  fs.unlink(path.join(UPLOAD_DIR, r.filename), () => {});
  const wasPrimary = r.isPrimary;
  r.deleteOne();
  if (wasPrimary && req.user.resumes.length) req.user.resumes[0].isPrimary = true;
  await req.user.save();
  res.json(req.user.toSafe().resumes);
}));

router.get('/me/resumes/:rid/analysis', auth, requireRole('seeker'), wrap(async (req, res) => {
  const user = await User.findById(req.user._id).select('+resumes.text');
  const r = user.resumes.id(req.params.rid);
  if (!r) return res.status(404).json({ message: 'Resume not found' });
  res.json(analyzeResume(r.text));
}));

// Download: the owner, a recruiter the seeker applied to, or an admin.
router.get('/:userId/resumes/:rid/file', auth, wrap(async (req, res) => {
  const owner = await User.findById(req.params.userId);
  const r = owner && owner.resumes.id(req.params.rid);
  if (!r) return res.status(404).json({ message: 'Resume not found' });
  const me = req.user;
  let allowed = String(me._id) === String(owner._id) || me.role === 'admin';
  if (!allowed && me.role === 'recruiter') allowed = !!(await Application.exists({ seeker: owner._id, recruiter: me._id }));
  if (!allowed) return res.status(403).json({ message: 'You do not have access to this resume' });
  const file = path.join(UPLOAD_DIR, r.filename);
  if (!fs.existsSync(file)) return res.status(404).json({ message: 'The file is no longer on the server. Ask the candidate to upload it again.' });
  res.download(file, r.originalName);
}));

// ---- Saved jobs ----
router.get('/me/saved', auth, requireRole('seeker'), wrap(async (req, res) => {
  const jobs = await Job.find({ _id: { $in: req.user.savedJobs } }).populate('company', 'name logo location');
  res.json(jobs);
}));

router.post('/me/saved/:jobId', auth, requireRole('seeker'), wrap(async (req, res) => {
  const id = req.params.jobId;
  const has = req.user.savedJobs.some((j) => String(j) === id);
  if (has) req.user.savedJobs = req.user.savedJobs.filter((j) => String(j) !== id);
  else {
    if (!(await Job.exists({ _id: id }))) return res.status(404).json({ message: 'Job not found' });
    req.user.savedJobs.push(id);
  }
  await req.user.save();
  res.json({ saved: !has, savedJobs: req.user.savedJobs });
}));

// ---- Seeker dashboard ----
router.get('/me/dashboard', auth, requireRole('seeker'), wrap(async (req, res) => {
  const { user, candidate } = await loadCandidate(req.user._id);
  const [applications, saved, interviews, jobs] = await Promise.all([
    Application.find({ seeker: user._id }).sort({ updatedAt: -1 }).populate({ path: 'job', select: 'title location workMode company', populate: { path: 'company', select: 'name logo' } }),
    Job.find({ _id: { $in: user.savedJobs } }).populate('company', 'name logo'),
    Interview.find({ seeker: user._id, status: 'Scheduled' }).sort({ date: 1 }).populate('job', 'title').populate('recruiter', 'name'),
    Job.find({ status: 'published' }).sort({ publishedAt: -1 }).limit(300).populate('company', 'name logo'),
  ]);
  const applied = new Set(applications.map((a) => String(a.job && a.job._id)));
  const recommended = jobs
    .filter((j) => !applied.has(String(j._id)))
    .map((j) => ({ job: j, match: matchJob(candidate, j) }))
    .sort((a, b) => b.match.score - a.match.score)
    .slice(0, 6);
  const statusCounts = {};
  applications.forEach((a) => { statusCounts[a.status] = (statusCounts[a.status] || 0) + 1; });
  res.json({ completion: profileCompletion(user.toSafe()), recommended, applications, saved, interviews, statusCounts });
}));

// Public profile, shown to recruiters reviewing an applicant.
router.get('/:id', auth, wrap(async (req, res) => {
  const u = await User.findById(req.params.id);
  if (!u) return res.status(404).json({ message: 'User not found' });
  const safe = u.toSafe();
  delete safe.savedJobs;
  delete safe.preferences;
  if (String(req.user._id) !== String(u._id) && req.user.role === 'seeker') {
    return res.json({ _id: safe._id, name: safe.name, headline: safe.headline, role: safe.role });
  }
  res.json(safe);
}));

module.exports = router;
