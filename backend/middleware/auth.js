const jwt = require('jsonwebtoken');
const { User } = require('../models');

const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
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

const authorizeRole = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Access denied. Insufficient permissions.'
      });
    }
    next();
  };
};

const isSuperAdmin = (user) => {
  return user.role === 'admin' && (user.permissions === null || user.permissions === undefined);
};

const authorizePermission = (resource, action) => {
  return (req, res, next) => {
    const { user } = req;
    if (!user) return res.status(401).json({ error: 'Not authenticated' });

    // Super admin: full unrestricted access
    if (isSuperAdmin(user)) return next();

    // Staff: read and write, but not delete
    if (user.role === 'staff') {
      if (action === 'delete') {
        return res.status(403).json({ error: 'Insufficient permissions' });
      }
      return next();
    }

    // Restricted admin: check specific permission
    if (user.role === 'admin' && user.permissions) {
      if (user.permissions[resource]?.[action]) return next();
      return res.status(403).json({ error: 'Insufficient permissions for this action' });
    }

    return res.status(403).json({ error: 'Access denied' });
  };
};

module.exports = { authenticateToken, authorizeRole, authorizePermission, isSuperAdmin };
