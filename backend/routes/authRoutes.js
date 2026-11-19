const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');
const { authLimiter } = require('../middleware/rateLimiter');

const JWT_SECRET = process.env.JWT_SECRET || 'heritagex_jwt_secret_key_default';

// Helper to convert section name to URL-friendly slug
function toSlug(text) {
  return text
    .toLowerCase()
    .replace(/[^\w ]+/g, '')
    .replace(/ +/g, '-');
}

/**
 * POST /api/auth/register
 * Register a new employee (SSE, JE, Technician, Admin)
 */
router.post('/register', authLimiter, verifyToken, requireRole('ADMIN', 'IC_TDH', 'MASTER'), async (req, res) => {
  try {
    const { employee_id, name, email, password, role = 'SSE', section } = req.body;
    // Anyone could previously self-register as ADMIN. Now only a signed-in ADMIN / IC-TDH may create accounts, and only ADMIN may create privileged ones.
    if (['ADMIN', 'DME', 'AME', 'IC_TDH'].includes(String(role).toUpperCase()) && !['ADMIN', 'MASTER'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Only ADMIN can create privileged accounts. Use User Management for SSE / PCO / RPF.' });
    }

    if (!employee_id || !name || !email || !password || !section) {
      return res.status(400).json({
        error: 'employee_id, name, email, password, and section are required fields'
      });
    }

    // Check if employee_id or email already exists
    const [existing] = await db.query(
      'SELECT id FROM employees WHERE employee_id = ? OR email = ?',
      [employee_id, email]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        error: 'An employee with this Employee ID or Email already exists'
      });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const [result] = await db.query(
      `INSERT INTO employees (employee_id, name, email, password, role, section)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [employee_id, name, email, hashedPassword, role.toUpperCase(), section]
    );

    res.status(201).json({
      message: 'Employee registered successfully',
      employeeId: result.insertId,
      profile: {
        id: result.insertId,
        employee_id,
        name,
        email,
        role: role.toUpperCase(),
        section
      }
    });
  } catch (error) {
    console.error('Error during registration:', error);
    res.status(500).json({ error: 'Failed to register employee' });
  }
});

/**
 * POST /api/auth/login
 * Employee / SSE Login
 * Accepts employee_id OR email along with password
 */
router.post('/login', authLimiter, async (req, res) => {
  try {
    const identifier = req.body.identifier || req.body.email || req.body.employee_id || req.body.phone;
    const { password } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({
        error: 'Email (or Employee ID) and password are required'
      });
    }

    // Find employee by employee_id, email, or phone
    const [rows] = await db.query(
      'SELECT * FROM employees WHERE employee_id = ? OR email = ? OR phone = ?',
      [identifier, identifier, identifier]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email/ID or password' });
    }

    const employee = rows[0];
    if (Number(employee.is_active) === 0) {
      return res.status(403).json({ error: 'This account has been deactivated. Contact the In-Charge (IC/TDH).' });
    }

    // Validate password
    const isMatch = await bcrypt.compare(password, employee.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email/ID or password' });
    }

    // Payload for JWT
    const payload = {
      id: employee.id,
      employee_id: employee.employee_id,
      name: employee.name,
      role: employee.role,
      section: employee.section,
      shop_slug: employee.shop_slug || null,
      email: employee.email
    };

    // Sign JWT (expires in 24 hours)
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '24h' });

    const userProfile = {
      id: employee.id,
      employee_id: employee.employee_id,
      name: employee.name,
      email: employee.email,
      phone: employee.phone,
      role: employee.role,
      section: employee.section,
      shop_slug: employee.shop_slug || null,
      must_change_password: Number(employee.must_change_password) === 1
    };

    res.json({
      message: 'Login successful',
      token,
      employee: userProfile,
      user: userProfile, // Compatible with frontends expecting either user or employee
      // Helpful metadata for frontend routing
      redirectUrl: `/dashboard/${toSlug(employee.section)}`,
      sectionSlug: toSlug(employee.section)
    });
  } catch (error) {
    console.error('Error during login:', error);
    res.status(500).json({ error: 'Internal server error during login' });
  }
});

/**
 * GET /api/auth/me
 * Get current logged in employee profile
 */
router.get('/me', verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id, employee_id, name, email, role, section, shop_slug, created_at FROM employees WHERE id = ?',
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    res.json({
      employee: rows[0],
      sectionSlug: toSlug(rows[0].section)
    });
  } catch (error) {
    console.error('Error fetching employee profile:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

module.exports = router;
