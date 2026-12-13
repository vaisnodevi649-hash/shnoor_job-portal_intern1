const Notification = require('../models/Notification');

let io = null;
const setIO = (instance) => { io = instance; };
const getIO = () => io;

async function notify(userId, type, text, link) {
  const n = await Notification.create({ user: userId, type, text, link });
  if (io) io.to(String(userId)).emit('notification', n);
  return n;
}

async function notifyMany(userIds, type, text, link) {
  if (!userIds.length) return;
  const docs = await Notification.insertMany(userIds.map((user) => ({ user, type, text, link })));
  if (io) docs.forEach((n) => io.to(String(n.user)).emit('notification', n));
}

module.exports = { setIO, getIO, notify, notifyMany };
