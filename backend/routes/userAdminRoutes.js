/**
 * User provisioning: the In-Charge (IC/TDH) - or ADMIN - creates SSE / PCO / RPF logins from the frontend.
 * Choose a position and a workshop; the account is written to `employees` with a one-time temporary password,
 * and the person signs in with Employee ID (or e-mail / phone) and lands in the assigned shop.
 * Privileged accounts (ADMIN, DME, AME, IC_TDH) are never created or changed here.
 */
const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const router = express.Router();
const db = require('../config/db');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');
const { SHOPS, shopBySlug } = require('../config/shops');

router.use(verifyToken, requireRole('IC_TDH', 'ADMIN', 'MASTER'));

const PRIVILEGED = ['ADMIN', 'MASTER', 'DME', 'AME', 'IC_TDH', 'DIRECTOR'];
// Positions the In-Charge can hand out. `shops` = which workshops each position may be assigned to.
const POSITIONS = {
  SSE: { label: 'SSE (Senior Section Engineer)', shops: SHOPS.filter((s) => ['shed', 'repair', 'office'].includes(s.kind) && !['pco', 'administration'].includes(s.slug)).map((s) => s.slug), designation: 'Senior Section Engineer' },
  PCO: { label: 'SSE/PCO (Planning & Control Office)', shops: ['pco'], designation: 'SSE, Planning & Control Office' },
  RPF: { label: 'RPF Gate Duty', shops: ['rpf'], designation: 'Railway Protection Force' },
};
// The backend role used by the permission checks (calendar, schedules, signing, ...) for each position + shop.
function backendRole(position, slug) {
  if (position === 'PCO') return 'PCO';
  if (position === 'RPF') return 'RPF';
  if (slug === 'cw-tdh-shed') return 'SSE_CW_SHED';   // Daily / A / B / C
  if (slug === 'carriage-wagon') return 'SSE_CW_WS';  // MOH / POH
  if (slug === 'paint-shop' || slug === 'painting') return 'SSE_PAINT';
  return 'SSE';
}
const positionOf = (role) => (role === 'PCO' ? 'PCO' : role === 'RPF' ? 'RPF' : ['SSE', 'SSE_CW_SHED', 'SSE_CW_WS', 'SSE_PAINT'].includes(role) ? 'SSE' : null);

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'; // no look-alike characters
function tempPassword(len = 10) { let out = ''; for (let i = 0; i < len; i += 1) out += ALPHABET[crypto.randomInt(ALPHABET.length)]; return out; }

const clean = (v, max) => String(v ?? '').trim().slice(0, max);
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const shape = (r) => ({
  id: r.id, employee_id: r.employee_id, name: r.name, email: r.email, phone: r.phone || '', role: r.role, position: positionOf(r.role),
  designation: r.designation || '', shop_slug: r.shop_slug || null, shop_name: (shopBySlug(r.shop_slug) || {}).name || r.section,
  is_active: Number(r.is_active) !== 0, managed: !PRIVILEGED.includes(r.role) && positionOf(r.role) !== null, created_at: r.created_at,
});

async function nextEmployeeId(slug, position) {
  const prefix = position === 'SSE' ? `SSE-${slug.replace(/[^a-z]/gi, '').slice(0, 4).toUpperCase()}` : position;
  for (let n = 1; n < 1000; n += 1) {
    const id = `${prefix}-${String(n).padStart(3, '0')}`;
    const [rows] = await db.query('SELECT id FROM employees WHERE employee_id = ?', [id]);
    if (!rows.length) return id;
  }
  throw new Error('Could not generate an employee ID');
}

// GET /api/users/options - dropdown data for the form
router.get('/options', (req, res) => {
  const availablePositions = Object.entries(POSITIONS)
    .filter(([value]) => value !== 'DIRECTOR')
    .map(([value, p]) => ({ value, label: p.label, designation: p.designation, shops: p.shops }));
  res.json({
    positions: availablePositions,
    shops: SHOPS.filter((s) => Object.values(POSITIONS).some((p) => p.shops.includes(s.slug))).map((s) => ({ slug: s.slug, name: s.name })),
  });
});

// GET /api/users?shop=&q=&status=active|inactive
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM employees ORDER BY id DESC');
    const q = clean(req.query.q, 80).toLowerCase();
    let list = rows.map(shape);
    if (req.query.shop) list = list.filter((u) => u.shop_slug === req.query.shop);
    if (req.query.status === 'active') list = list.filter((u) => u.is_active);
    if (req.query.status === 'inactive') list = list.filter((u) => !u.is_active);
    if (q) list = list.filter((u) => [u.name, u.employee_id, u.email, u.shop_name].some((x) => String(x).toLowerCase().includes(q)));
    res.json(list);
  } catch (e) { console.error('users list:', e); res.status(500).json({ error: 'Failed to load users' }); }
});

// POST /api/users  { name, employee_id?, email?, phone?, position, shop_slug, designation?, allow_additional? }
router.post('/', async (req, res) => {
  try {
    const b = req.body || {};
    const position = String(b.position || '').toUpperCase();
    const def = POSITIONS[position];
    if (!def) return res.status(400).json({ error: `position must be one of ${Object.keys(POSITIONS).join(', ')}` });
    const slug = def.shops.length === 1 ? def.shops[0] : clean(b.shop_slug, 50);
    if (!def.shops.includes(slug)) return res.status(400).json({ error: 'Choose the workshop this person is assigned to.' });
    const shop = shopBySlug(slug);
    const name = clean(b.name, 100);
    if (name.length < 2) return res.status(400).json({ error: 'Enter the full name.' });
    const phone = clean(b.phone, 20);
    if (phone && !/^[0-9+\-\s]{7,20}$/.test(phone)) return res.status(400).json({ error: 'Phone number looks wrong.' });
    let employeeId = clean(b.employee_id, 50).toUpperCase();
    if (employeeId && !/^[A-Z0-9._\/-]{3,50}$/.test(employeeId)) return res.status(400).json({ error: 'Employee ID may use letters, digits and - . _ / only (3-50 characters).' });
    if (!employeeId) employeeId = await nextEmployeeId(slug, position);
    let email = clean(b.email, 100).toLowerCase();
    if (email && !isEmail(email)) return res.status(400).json({ error: 'E-mail address looks wrong.' });
    const noEmail = !email;
    if (noEmail) email = `${employeeId.toLowerCase().replace(/[^a-z0-9]/g, '.')}@users.heritagex.local`; // keeps the unique e-mail column filled; OTP reset needs a real e-mail
    const [dup] = await db.query('SELECT employee_id, email FROM employees WHERE employee_id = ? OR email = ?', [employeeId, email]);
    if (dup.length) return res.status(409).json({ error: dup[0].employee_id === employeeId ? `Employee ID ${employeeId} already exists.` : 'This e-mail is already registered.' });
    if (position === 'SSE' && !b.allow_additional) {
      const [same] = await db.query("SELECT name FROM employees WHERE shop_slug = ? AND role IN ('SSE', 'SSE_CW_SHED', 'SSE_CW_WS') AND is_active = 1", [slug]);
      if (same.length) return res.status(409).json({ error: `${shop.name} already has an active SSE (${same[0].name}). Confirm to add another.`, code: 'SHOP_HAS_SSE' });
    }
    const password = tempPassword();
    const hash = await bcrypt.hash(password, 10);
    const [r] = await db.query(
      'INSERT INTO employees (employee_id, name, email, phone, password, role, section, shop_slug, designation, is_active, created_by_id, must_change_password) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 1)',
      [employeeId, name, email, phone || null, hash, backendRole(position, slug), shop.name, slug, clean(b.designation, 100) || def.designation, req.user.id]);
    const [row] = await db.query('SELECT * FROM employees WHERE id = ?', [r.insertId]);
    // The temporary password is returned exactly once and never stored in readable form.
    res.status(201).json({ user: shape(row[0]), credentials: { login_id: employeeId, temp_password: password }, warnings: noEmail ? ['No e-mail was given, so "Forgot password" (OTP) will not work for this user until an e-mail is added.'] : [] });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY' || /UNIQUE/i.test(e.message || '')) return res.status(409).json({ error: 'Employee ID or e-mail already exists.' });
    console.error('users create:', e); res.status(500).json({ error: 'Failed to create the user' });
  }
});

async function managed(req, res) {
  const [rows] = await db.query('SELECT * FROM employees WHERE id = ?', [req.params.id]);
  if (!rows.length) { res.status(404).json({ error: 'User not found' }); return null; }
  if (!shape(rows[0]).managed) { res.status(403).json({ error: 'This account is not managed here (administrator accounts are protected).' }); return null; }
  return rows[0];
}

// PATCH /api/users/:id  { name, email, phone, designation, position, shop_slug, is_active }
router.patch('/:id', async (req, res) => {
  try {
    const cur = await managed(req, res); if (!cur) return;
    const b = req.body || {};
    const position = String(b.position || positionOf(cur.role)).toUpperCase();
    const def = POSITIONS[position];
    if (!def) return res.status(400).json({ error: 'Invalid position' });
    const slug = def.shops.length === 1 ? def.shops[0] : clean(b.shop_slug || cur.shop_slug, 50);
    if (!def.shops.includes(slug)) return res.status(400).json({ error: 'Choose a valid workshop for this position.' });
    const active = b.is_active === undefined ? Number(cur.is_active) !== 0 : Boolean(b.is_active);
    if (!active && cur.id === req.user.id) return res.status(400).json({ error: 'You cannot deactivate your own account.' });
    const name = clean(b.name ?? cur.name, 100); if (name.length < 2) return res.status(400).json({ error: 'Enter the full name.' });
    const email = clean(b.email ?? cur.email, 100).toLowerCase(); if (!isEmail(email)) return res.status(400).json({ error: 'E-mail address looks wrong.' });
    const [dup] = await db.query('SELECT id FROM employees WHERE email = ? AND id <> ?', [email, cur.id]);
    if (dup.length) return res.status(409).json({ error: 'This e-mail is already registered.' });
    await db.query('UPDATE employees SET name = ?, email = ?, phone = ?, role = ?, section = ?, shop_slug = ?, designation = ?, is_active = ? WHERE id = ?',
      [name, email, clean(b.phone ?? cur.phone, 20) || null, backendRole(position, slug), shopBySlug(slug).name, slug, clean(b.designation ?? cur.designation, 100) || def.designation, active ? 1 : 0, cur.id]);
    const [row] = await db.query('SELECT * FROM employees WHERE id = ?', [cur.id]);
    res.json(shape(row[0]));
  } catch (e) { console.error('users update:', e); res.status(500).json({ error: 'Failed to update the user' }); }
});

// POST /api/users/:id/reset-password - new one-time temporary password
router.post('/:id/reset-password', async (req, res) => {
  try {
    const cur = await managed(req, res); if (!cur) return;
    const password = tempPassword();
    await db.query('UPDATE employees SET password = ?, must_change_password = 1 WHERE id = ?', [await bcrypt.hash(password, 10), cur.id]);
    res.json({ credentials: { login_id: cur.employee_id, temp_password: password } });
  } catch (e) { console.error('users reset:', e); res.status(500).json({ error: 'Failed to reset the password' }); }
});

module.exports = router;
