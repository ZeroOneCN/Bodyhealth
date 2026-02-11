const jwt = require('jsonwebtoken');
const { User } = require('../models');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

const isAdminUser = (user) => {
  if (!user) return false;
  if (String(user.role || '').toLowerCase() === 'admin') return true;
  const userId = user.id;
  const username = String(user.username || '').trim();
  const email = String(user.email || '').trim();

  const idList = String(process.env.ADMIN_USER_IDS || '')
    .split(',')
    .map((x) => Number.parseInt(String(x).trim(), 10))
    .filter((n) => Number.isInteger(n));
  if (idList.includes(userId)) return true;

  const usernameList = String(process.env.ADMIN_USERNAMES || '')
    .split(',')
    .map((x) => String(x).trim())
    .filter(Boolean);
  if (usernameList.includes(username)) return true;

  const emailList = String(process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((x) => String(x).trim())
    .filter(Boolean);
  if (emailList.includes(email)) return true;

  return username === 'admin';
};

const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findByPk(decoded.userId);
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
};

const generateToken = (userId) => {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '24h' });
};

const requireAdmin = (req, res, next) => {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  next();
};

module.exports = {
  authenticateToken,
  generateToken,
  isAdminUser,
  requireAdmin
};
