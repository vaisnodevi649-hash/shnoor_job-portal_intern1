const jwt = require('jsonwebtoken');
const User = require('../models/User');

const SECRET = () => process.env.JWT_SECRET || 'dev-secret-change-me';

function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, SECRET(), { expiresIn: '7d' });
}

async function loadUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, SECRET());
    const user = await User.findById(payload.id);
    if (!user || !user.isActive) return null;
    return user;
  } catch {
    return null;
  }
}

async function auth(req, res, next) {
  const user = await loadUser(req);
  if (!user) return res.status(401).json({ message: 'Please log in' });
  req.user = user;
  next();
}

async function optionalAuth(req, res, next) {
  req.user = await loadUser(req);
  next();
}

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ message: 'You do not have access to this' });
  }
  next();
};

module.exports = { auth, optionalAuth, requireRole, signToken, SECRET };
