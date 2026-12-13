// Direct messages and notifications.
const router = require('express').Router();
const mongoose = require('mongoose');
const Message = require('../models/Message');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { auth } = require('../middleware/auth');
const { wrap } = require('../middleware/error');
const { getIO, notify } = require('../services/notify');

router.use(auth);

router.get('/notifications', wrap(async (req, res) => {
  const items = await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50);
  const unread = await Notification.countDocuments({ user: req.user._id, read: false });
  res.json({ items, unread });
}));

router.patch('/notifications/read-all', wrap(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
  res.json({ ok: true });
}));

router.patch('/notifications/:id/read', wrap(async (req, res) => {
  await Notification.updateOne({ _id: req.params.id, user: req.user._id }, { read: true });
  res.json({ ok: true });
}));

// One row per person you've talked to, with the last message and unread count.
router.get('/conversations', wrap(async (req, res) => {
  const me = new mongoose.Types.ObjectId(String(req.user._id));
  const rows = await Message.aggregate([
    { $match: { $or: [{ from: me }, { to: me }] } },
    { $sort: { createdAt: -1 } },
    { $group: {
      _id: { $cond: [{ $eq: ['$from', me] }, '$to', '$from'] },
      last: { $first: '$$ROOT' },
      unread: { $sum: { $cond: [{ $and: [{ $eq: ['$to', me] }, { $eq: ['$read', false] }] }, 1, 0] } },
    } },
    { $sort: { 'last.createdAt': -1 } },
  ]);
  const users = await User.find({ _id: { $in: rows.map((r) => r._id) } }).select('name role headline avatar');
  const byId = Object.fromEntries(users.map((u) => [String(u._id), u]));
  res.json(rows.filter((r) => byId[String(r._id)]).map((r) => ({ user: byId[String(r._id)], last: r.last, unread: r.unread })));
}));

router.get('/:userId', wrap(async (req, res) => {
  const other = await User.findById(req.params.userId).select('name role headline avatar');
  if (!other) return res.status(404).json({ message: 'User not found' });
  const me = req.user._id;
  const messages = await Message.find({ $or: [{ from: me, to: other._id }, { from: other._id, to: me }] }).sort({ createdAt: 1 }).limit(500);
  await Message.updateMany({ from: other._id, to: me, read: false }, { read: true });
  res.json({ user: other, messages });
}));

router.post('/:userId', wrap(async (req, res) => {
  const text = String(req.body.text || '').trim();
  if (!text) return res.status(400).json({ message: 'Message is empty' });
  const other = await User.findById(req.params.userId);
  if (!other || !other.isActive) return res.status(404).json({ message: 'User not found' });
  if (String(other._id) === String(req.user._id)) return res.status(400).json({ message: 'You cannot message yourself' });
  const msg = await Message.create({ from: req.user._id, to: other._id, text });
  const io = getIO();
  if (io) io.to(String(other._id)).emit('message', msg);
  notify(other._id, 'message', `New message from ${req.user.name}`, `/messages/${req.user._id}`).catch(console.error);
  res.status(201).json(msg);
}));

module.exports = router;
