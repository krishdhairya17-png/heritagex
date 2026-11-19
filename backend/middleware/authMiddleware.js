const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'heritagex_jwt_secret_key_default';

/**
 * Middleware to verify JWT token in Authorization header
 */
async function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  let token = authHeader && authHeader.split(' ')[1]; // Bearer <token>
  if (!token && req.query?.token) {
    token = req.query.token;
  }

  if (!token) {
    return res.status(401).json({
      error: 'Access denied. No token provided.'
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded; // { id, employee_id, name, role, section }
    // A deactivated or deleted account loses access immediately, whichever way its token was issued (password or OTP).
    const db = require('../config/db');
    try {
      const [rows] = await db.query('SELECT is_active, pwd_changed_at FROM employees WHERE id = ?', [decoded.id]);
      if (!rows.length) return res.status(401).json({ error: 'This account no longer exists.' });
      if (rows[0].pwd_changed_at && Number(decoded.iat || 0) < Number(rows[0].pwd_changed_at)) return res.status(401).json({ error: 'Your password was changed. Please sign in again.' });
      if (Number(rows[0].is_active) === 0) return res.status(403).json({ error: 'This account has been deactivated. Contact the In-Charge (IC/TDH).' });
    } catch (dbErr) {
      // Database not migrated yet (no is_active column): do not lock everybody out; ensureSchema adds the column at start-up.
      if (dbErr.code === 'ER_BAD_FIELD_ERROR' || /no such column|unknown column/i.test(dbErr.message || '')) console.warn('employees.is_active missing - active check skipped until the database is migrated.');
      else throw dbErr;
    }
    next();
  } catch (err) {
    if (err.name !== 'JsonWebTokenError' && err.name !== 'TokenExpiredError' && err.name !== 'NotBeforeError') {
      console.error('verifyToken failed:', err);
      return res.status(500).json({ error: 'Could not verify the session.' });
    }
    return res.status(403).json({
      error: 'Invalid or expired token.'
    });
  }
}

/**
 * Middleware to restrict access by role (e.g. SSE, ADMIN)
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access forbidden. Required role: ${allowedRoles.join(' or ')}`
      });
    }
    next();
  };
}

module.exports = {
  verifyToken,
  requireRole
};

/** Shop staff may only act for their own shop; officials (ADMIN/DME/AME/IC_TDH) are not shop-bound. */
async function loadShopSlug(user) {
  if (user.shop_slug !== undefined) return user.shop_slug;
  const db = require('../config/db');
  const [rows] = await db.query('SELECT shop_slug FROM employees WHERE id = ?', [user.id]);
  return rows[0]?.shop_slug || null;
}

module.exports.loadShopSlug = loadShopSlug;
