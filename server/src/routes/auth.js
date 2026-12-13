const router = require('express').Router();
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { rateLimit } = require('express-rate-limit');
const User = require('../models/User');
const Company = require('../models/Company');
const { auth, signToken } = require('../middleware/auth');
const { wrap } = require('../middleware/error');

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 50, standardHeaders: true, legacyHeaders: false });
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e || '');

router.post('/register', limiter, wrap(async (req, res) => {
  const { name, email, password, role, companyName } = req.body;
  if (!name || !emailOk(email)) return res.status(400).json({ message: 'Enter your name and a valid email' });
  if (!password || password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });
  const finalRole = role === 'recruiter' ? 'recruiter' : 'seeker';
  if (finalRole === 'recruiter' && !companyName) return res.status(400).json({ message: 'Company name is required for recruiters' });
  if (await User.exists({ email: email.toLowerCase() })) return res.status(409).json({ message: 'An account with this email already exists' });

  const user = await User.create({ name, email, password: await bcrypt.hash(password, 10), role: finalRole });
  if (finalRole === 'recruiter') {
    const company = await Company.create({ name: companyName, owner: user._id });
    user.company = company._id;
    await user.save();
  }
  res.status(201).json({ token: signToken(user), user: user.toSafe() });
}));

router.post('/login', limiter, wrap(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: String(email || '').toLowerCase() }).select('+password');
  if (!user || !(await bcrypt.compare(password || '', user.password))) {
    return res.status(401).json({ message: 'Wrong email or password' });
  }
  if (!user.isActive) return res.status(403).json({ message: 'This account has been suspended' });
  res.json({ token: signToken(user), user: user.toSafe() });
}));

// Tokens are stateless, so logging out is handled by the client discarding it.
router.post('/logout', (req, res) => res.json({ message: 'Logged out' }));

router.get('/me', auth, (req, res) => res.json({ user: req.user.toSafe() }));

router.post('/forgot-password', limiter, wrap(async (req, res) => {
  const user = await User.findOne({ email: String(req.body.email || '').toLowerCase() });
  const response = { message: 'If that email is registered, a reset link has been sent.' };
  if (user) {
    const raw = crypto.randomBytes(32).toString('hex');
    user.resetToken = crypto.createHash('sha256').update(raw).digest('hex');
    user.resetTokenExp = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();
    const link = `${process.env.CLIENT_URL || ''}/reset-password/${raw}`;
    // No mail service is configured yet. The link is logged, and in demo
    // mode returned to the client so the flow can be tried end to end.
    console.log(`Password reset link for ${user.email}: ${link}`);
    if (process.env.DEMO_RESET_LINKS === 'true') response.resetLink = `/reset-password/${raw}`;
  }
  res.json(response);
}));

router.post('/reset-password/:token', limiter, wrap(async (req, res) => {
  const { password } = req.body;
  if (!password || password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });
  const hashed = crypto.createHash('sha256').update(req.params.token).digest('hex');
  const user = await User.findOne({ resetToken: hashed, resetTokenExp: { $gt: new Date() } });
  if (!user) return res.status(400).json({ message: 'This reset link is invalid or has expired' });
  user.password = await bcrypt.hash(password, 10);
  user.resetToken = undefined;
  user.resetTokenExp = undefined;
  await user.save();
  res.json({ message: 'Password updated. You can log in now.' });
}));

router.put('/change-password', auth, wrap(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');
  if (!(await bcrypt.compare(currentPassword || '', user.password))) return res.status(400).json({ message: 'Current password is wrong' });
  if (!newPassword || newPassword.length < 6) return res.status(400).json({ message: 'New password must be at least 6 characters' });
  user.password = await bcrypt.hash(newPassword, 10);
  await user.save();
  res.json({ message: 'Password changed' });
}));

module.exports = router;
