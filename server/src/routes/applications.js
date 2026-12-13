// Applications and interview scheduling.
const router = require('express').Router();
const Application = require('../models/Application');
const Interview = require('../models/Interview');
const Job = require('../models/Job');
const { auth, requireRole } = require('../middleware/auth');
const { wrap } = require('../middleware/error');
const { matchJob } = require('../services/matcher');
const { loadCandidate } = require('../services/candidate');
const { notify } = require('../services/notify');

router.use(auth);

// ---- Applications ----
router.post('/', requireRole('seeker'), wrap(async (req, res) => {
  const { jobId, resumeId, coverLetter } = req.body;
  const job = await Job.findById(jobId);
  if (!job || job.status !== 'published') return res.status(404).json({ message: 'This job is not accepting applications' });
  const { user, candidate } = await loadCandidate(req.user._id);
  const resume = resumeId ? user.resumes.id(resumeId) : user.resumes.find((r) => r.isPrimary);
  if (!resume) return res.status(400).json({ message: 'Upload a resume before applying' });
  if (await Application.exists({ job: job._id, seeker: user._id })) return res.status(409).json({ message: 'You already applied to this job' });

  const app = await Application.create({
    job: job._id, seeker: user._id, recruiter: job.recruiter, resumeId: resume._id, resumeName: resume.originalName,
    coverLetter, matchScore: matchJob(candidate, job).score, history: [{ status: 'Applied' }],
  });
  notify(job.recruiter, 'application', `${user.name} applied for ${job.title}`, `/recruiter/jobs/${job._id}/applicants`).catch(console.error);
  res.status(201).json(app);
}));

router.get('/mine', requireRole('seeker'), wrap(async (req, res) => {
  const apps = await Application.find({ seeker: req.user._id }).sort({ updatedAt: -1 })
    .populate({ path: 'job', select: 'title location workMode status company', populate: { path: 'company', select: 'name logo' } });
  res.json(apps);
}));

// All applications across a recruiter's jobs, e.g. ?status=Shortlisted
router.get('/received', requireRole('recruiter'), wrap(async (req, res) => {
  const filter = { recruiter: req.user._id };
  if (req.query.status) filter.status = req.query.status;
  const apps = await Application.find(filter).sort({ updatedAt: -1 }).populate('job', 'title').populate('seeker', 'name email headline');
  res.json(apps);
}));

router.patch('/:id/status', requireRole('recruiter', 'admin'), wrap(async (req, res) => {
  const { status, notes } = req.body;
  if (!Application.STATUSES.includes(status)) return res.status(400).json({ message: 'Invalid status' });
  const app = await Application.findById(req.params.id).populate('job', 'title');
  if (!app) return res.status(404).json({ message: 'Application not found' });
  if (req.user.role !== 'admin' && String(app.recruiter) !== String(req.user._id)) return res.status(403).json({ message: 'Not your applicant' });
  if (app.status !== status) {
    app.status = status;
    app.history.push({ status });
    notify(app.seeker, 'application', `Your application for ${app.job.title} is now: ${status}`, '/dashboard').catch(console.error);
  }
  if (notes !== undefined) app.recruiterNotes = notes;
  await app.save();
  res.json(app);
}));

router.delete('/:id', requireRole('seeker'), wrap(async (req, res) => {
  const app = await Application.findOneAndDelete({ _id: req.params.id, seeker: req.user._id });
  if (!app) return res.status(404).json({ message: 'Application not found' });
  await Interview.deleteMany({ application: app._id });
  res.json({ message: 'Application withdrawn' });
}));

// ---- Interviews ----
const INTERVIEW_FIELDS = ['date', 'time', 'durationMins', 'mode', 'meetingLink', 'location', 'notes', 'status'];
const pick = (b) => Object.fromEntries(INTERVIEW_FIELDS.filter((f) => b[f] !== undefined).map((f) => [f, b[f]]));

router.get('/interviews', wrap(async (req, res) => {
  const key = req.user.role === 'recruiter' ? 'recruiter' : 'seeker';
  const list = await Interview.find({ [key]: req.user._id }).sort({ date: 1, time: 1 })
    .populate('job', 'title').populate('seeker', 'name email').populate('recruiter', 'name email');
  res.json(list);
}));

router.post('/:id/interview', requireRole('recruiter'), wrap(async (req, res) => {
  const app = await Application.findById(req.params.id).populate('job', 'title');
  if (!app || String(app.recruiter) !== String(req.user._id)) return res.status(404).json({ message: 'Application not found' });
  if (!req.body.date || !req.body.time) return res.status(400).json({ message: 'Pick a date and time' });
  const interview = await Interview.create({ ...pick(req.body), application: app._id, job: app.job._id, seeker: app.seeker, recruiter: req.user._id });
  if (app.status !== 'Interview') {
    app.status = 'Interview';
    app.history.push({ status: 'Interview' });
    await app.save();
  }
  notify(app.seeker, 'interview', `Interview scheduled for ${app.job.title} on ${interview.date} at ${interview.time}`, '/interviews').catch(console.error);
  res.status(201).json(interview);
}));

router.put('/interviews/:iid', requireRole('recruiter'), wrap(async (req, res) => {
  const iv = await Interview.findOne({ _id: req.params.iid, recruiter: req.user._id }).populate('job', 'title');
  if (!iv) return res.status(404).json({ message: 'Interview not found' });
  Object.assign(iv, pick(req.body));
  await iv.save();
  const what = iv.status === 'Cancelled' ? 'cancelled' : `updated: ${iv.date} at ${iv.time}`;
  notify(iv.seeker, 'interview', `Interview for ${iv.job.title} ${what}`, '/interviews').catch(console.error);
  res.json(iv);
}));

module.exports = router;
