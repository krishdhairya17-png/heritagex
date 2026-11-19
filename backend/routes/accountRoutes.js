/**
 * My Account: profile and password change confirmed by an e-mailed OTP.
 *  - OTP: 6 digits, stored hashed, valid 10 minutes, single use, 5 wrong tries lock the account's OTPs for 15 minutes, 3 sends per hour.
 *  - New password must satisfy lib/passwordPolicy and differ from the last 5 passwords.
 *  - A successful change signs every other session out (tokens issued before `pwd_changed_at` are rejected by verifyToken).
 * The older Forgot-password OTP routes (otpAuthRoutes.js) are not touched.
 */
const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const router = express.Router();
const db = require('../config/db');
const { verifyToken } = require('../middleware/authMiddleware');
const { failedRules, MESSAGES } = require('../lib/passwordPolicy');
const { shopBySlug } = require('../config/shops');
const { processSignature, sniffMime } = require('../lib/signatureProcessor');
const { canRoleHoldSignature, isOperationsEnabled, isSectionAllowed } = require('../config/sections');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 }, // 8 MB limit
});

const SIGNATURES_DIR = path.join(__dirname, '..', 'uploads', 'signatures');
if (!fs.existsSync(SIGNATURES_DIR)) {
  try { fs.mkdirSync(SIGNATURES_DIR, { recursive: true }); } catch (_) { }
}

const JWT_SECRET = process.env.JWT_SECRET || 'heritagex_jwt_secret_key_default';
const OTP_TTL_MS = 10 * 60 * 1000, LOCK_MS = 15 * 60 * 1000, MAX_TRIES = 5, MAX_SENDS_PER_HOUR = 3, HISTORY = 5;
const PLACEHOLDER_MAIL = /@users\.heritagex\.local$/i;

router.use(verifyToken);

const hashOtp = (otp, employeeId) => crypto.createHash('sha256').update(`${otp}:${employeeId}:${JWT_SECRET}`).digest('hex');
const maskEmail = (e) => { const [l, d] = String(e).split('@'); return `${l.slice(0, 2)}${'*'.repeat(Math.max(l.length - 2, 3))}@${d}`; };

function transporter() {
  if (process.env.NODE_ENV === 'test' || !process.env.EMAIL_USER || !process.env.EMAIL_PASS) return null;
  return require('nodemailer').createTransport({ service: 'gmail', auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS } });
}
async function sendMail(to, subject, text) {
  const t = transporter();
  if (!t) return false;
  await t.sendMail({ from: `"HeritageX Workshop" <${process.env.EMAIL_USER}>`, to, subject, text });
  return true;
}
async function me(req) { const [r] = await db.query('SELECT * FROM employees WHERE id = ?', [req.user.id]); return r[0]; }

// GET /api/account/me
router.get('/me', async (req, res) => {
  try {
    const e = await me(req);
    res.json({
      id: e.id, employee_id: e.employee_id, name: e.name, designation: e.designation || '', role: e.role, shop_slug: e.shop_slug || null,
      shop_name: (shopBySlug(e.shop_slug) || {}).name || e.section, email: e.email, phone: e.phone || '',
      email_masked: PLACEHOLDER_MAIL.test(e.email) ? null : maskEmail(e.email), has_email: !PLACEHOLDER_MAIL.test(e.email),
      must_change_password: Number(e.must_change_password) === 1,
    });
  } catch (err) { console.error('account me:', err); res.status(500).json({ error: 'Failed to load your account' }); }
});

// GET /api/account/password-policy
router.get('/password-policy', (req, res) => res.json({ rules: Object.entries(MESSAGES).map(([id, label]) => ({ id, label })) }));

// POST /api/account/password/otp - e-mail a one-time code to the registered address
router.post('/password/otp', async (req, res) => {
  try {
    const e = await me(req);
    if (PLACEHOLDER_MAIL.test(e.email)) return res.status(400).json({ error: 'No e-mail address is registered for you. Ask the In-Charge (IC/TDH) to add it.' });
    const now = Date.now();
    const [locked] = await db.query('SELECT locked_until FROM account_otps WHERE employee_id = ? AND locked_until > ? LIMIT 1', [e.id, now]);
    if (locked.length) return res.status(429).json({ error: 'Too many wrong codes. Try again in a few minutes.' });
    const [recent] = await db.query('SELECT COUNT(*) AS n FROM account_otps WHERE employee_id = ? AND created_at > ?', [e.id, now - 3600000]);
    if (Number(recent[0].n) >= MAX_SENDS_PER_HOUR) return res.status(429).json({ error: 'You can request at most 3 codes per hour.' });
    const [prev] = await db.query('SELECT created_at FROM account_otps WHERE employee_id = ? ORDER BY id DESC LIMIT 1', [e.id]);
    if (prev.length && now - Number(prev[0].created_at) < 60000) return res.status(429).json({ error: 'Wait 60 seconds before asking for another code.' });
    const otp = String(crypto.randomInt(100000, 1000000));
    await db.query("UPDATE account_otps SET used = 1 WHERE employee_id = ? AND purpose = 'password' AND used = 0", [e.id]); // only the newest code works
    await db.query("INSERT INTO account_otps (employee_id, purpose, otp_hash, attempts, used, expires_at, created_at) VALUES (?, 'password', ?, 0, 0, ?, ?)", [e.id, hashOtp(otp, e.employee_id), now + OTP_TTL_MS, now]);
    const sent = await sendMail(e.email, 'HeritageX Workshop - password change code', `Hello ${e.name},\n\nYour code to change your HeritageX password is ${otp}.\nIt is valid for 10 minutes and works once. If you did not ask for it, ignore this message and tell the In-Charge.\n`);
    if (!sent) {
      if (process.env.NODE_ENV === 'production') return res.status(503).json({ error: 'E-mail is not configured on the server (EMAIL_USER / EMAIL_PASS).' });
      console.log(`[Mock e-mail] password OTP for ${e.employee_id}: ${otp}`); // development only
    }
    const body = { message: `A 6-digit code was sent to ${maskEmail(e.email)}.`, destination: maskEmail(e.email), expires_in: OTP_TTL_MS / 1000 };
    if (process.env.NODE_ENV === 'test') body.test_otp = otp;
    res.json(body);
  } catch (err) { console.error('account otp:', err); res.status(500).json({ error: 'Failed to send the code' }); }
});

// POST /api/account/password/change  { otp, new_password }
router.post('/password/change', async (req, res) => {
  try {
    const e = await me(req);
    const { otp, new_password: pw } = req.body || {};
    if (!/^\d{6}$/.test(String(otp || ''))) return res.status(400).json({ error: 'Enter the 6-digit code.' });
    const now = Date.now();
    const [rows] = await db.query("SELECT * FROM account_otps WHERE employee_id = ? AND purpose = 'password' AND used = 0 ORDER BY id DESC LIMIT 1", [e.id]);
    const rec = rows[0];
    if (!rec || Number(rec.expires_at) < now) return res.status(400).json({ error: 'The code has expired. Request a new one.' });
    if (Number(rec.locked_until || 0) > now) return res.status(429).json({ error: 'Too many wrong codes. Try again later.' });
    const given = Buffer.from(hashOtp(String(otp), e.employee_id)); const want = Buffer.from(rec.otp_hash);
    if (given.length !== want.length || !crypto.timingSafeEqual(given, want)) {
      const tries = Number(rec.attempts) + 1;
      await db.query('UPDATE account_otps SET attempts = ?, locked_until = ?, used = ? WHERE id = ?', [tries, tries >= MAX_TRIES ? now + LOCK_MS : null, tries >= MAX_TRIES ? 1 : 0, rec.id]);
      return res.status(400).json({ error: tries >= MAX_TRIES ? 'Too many wrong codes. Locked for 15 minutes.' : `Wrong code. ${MAX_TRIES - tries} tries left.` });
    }
    // The code is right: check the password BEFORE burning the code, so a weak password can be corrected without a new OTP.
    const failed = failedRules(pw, e);
    if (failed.length) return res.status(400).json({ error: 'The password is too weak.', failed, details: failed.map((id) => MESSAGES[id]) });
    const [hist] = await db.query('SELECT hash FROM password_history WHERE employee_id = ? ORDER BY id DESC LIMIT ?', [e.id, HISTORY]);
    for (const h of [{ hash: e.password }, ...hist]) {
      if (await bcrypt.compare(String(pw), h.hash)) return res.status(400).json({ error: `Choose a password you have not used in your last ${HISTORY} passwords.`, failed: ['history'] });
    }
    const hash = await bcrypt.hash(String(pw), 12);
    const sec = Math.floor(now / 1000);
    await db.query('INSERT INTO password_history (employee_id, hash, created_at) VALUES (?, ?, ?)', [e.id, e.password, now]);
    await db.query('UPDATE employees SET password = ?, must_change_password = 0, pwd_changed_at = ? WHERE id = ?', [hash, sec, e.id]);
    await db.query('UPDATE account_otps SET used = 1 WHERE employee_id = ?', [e.id]);
    // Every other session dies (iat < pwd_changed_at); this one continues with a fresh token.
    const token = jwt.sign({ id: e.id, employee_id: e.employee_id, name: e.name, role: e.role, section: e.section }, JWT_SECRET, { expiresIn: '24h' });
    try { await sendMail(e.email, 'HeritageX Workshop - your password was changed', `Hello ${e.name},\n\nYour HeritageX password was just changed. If this was not you, tell the In-Charge (IC/TDH) immediately.\n`); } catch (m) { console.warn('Password-change notice not sent:', m.message); }
    res.json({ message: 'Password changed. Other devices have been signed out.', token });
  } catch (err) { console.error('account change:', err); res.status(500).json({ error: 'Failed to change the password' }); }
});

// PATCH /api/account/profile { phone } - e-mail changes need the OTP flow and are not offered here
router.patch('/profile', async (req, res) => {
  try {
    const phone = String((req.body || {}).phone ?? '').trim().slice(0, 20);
    if (phone && !/^[0-9+\-\s]{7,20}$/.test(phone)) return res.status(400).json({ error: 'Phone number looks wrong.' });
    await db.query('UPDATE employees SET phone = ? WHERE id = ?', [phone || null, req.user.id]);
    res.json({ phone });
  } catch (err) { res.status(500).json({ error: 'Failed to save' }); }
});

// GET /api/account/preferences
router.get('/preferences', async (req, res) => {
  try {
    const e = await me(req);
    res.json({ active_section: e.active_section || 'workshop' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load preferences' });
  }
});

// PUT /api/account/preferences
router.put('/preferences', async (req, res) => {
  try {
    const { active_section } = req.body || {};
    if (!['operations', 'workshop'].includes(active_section)) {
      return res.status(400).json({ error: "active_section must be 'operations' or 'workshop'" });
    }
    const e = await me(req);
    if (active_section === 'operations' && (!isOperationsEnabled() || !isSectionAllowed(e.role, 'operations'))) {
      return res.status(403).json({ error: 'Operations section is not accessible for your role' });
    }
    await db.query('UPDATE employees SET active_section = ? WHERE id = ?', [active_section, e.id]);
    res.json({ active_section });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save preferences' });
  }
});

// --- Signature Endpoints ---

function checkSignatureRole(req, res, next) {
  if (!canRoleHoldSignature(req.user.role)) {
    return res.status(403).json({ error: 'Your role is not authorized to hold a signature' });
  }
  next();
}

// GET /api/account/signature
router.get('/signature', checkSignatureRole, async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT id, employee_id, version, sha256, width, height, ink_color, status, created_at FROM user_signatures WHERE employee_id = ? AND status = 'Active' ORDER BY id DESC LIMIT 1",
      [req.user.employee_id]
    );
    if (!rows.length) {
      return res.json({ has_signature: false, signature: null });
    }
    const sig = rows[0];
    res.json({
      has_signature: true,
      signature: {
        id: sig.id,
        version: sig.version,
        ink_color: sig.ink_color,
        width: sig.width,
        height: sig.height,
        status: sig.status,
        created_at: sig.created_at,
        url: '/api/account/signature/image',
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch signature' });
  }
});

function resolveSignaturePath(fileNameOrPath) {
  if (!fileNameOrPath) return null;
  const cleanName = path.basename(fileNameOrPath);
  const candidates = [
    path.join(SIGNATURES_DIR, cleanName),
    path.join(SIGNATURES_DIR, fileNameOrPath),
    path.resolve(__dirname, '..', 'uploads', 'signatures', cleanName),
    path.resolve(process.cwd(), 'uploads', 'signatures', cleanName),
    path.resolve(process.cwd(), 'backend', 'uploads', 'signatures', cleanName),
    path.resolve(fileNameOrPath)
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

// GET /api/account/signature/image
router.get('/signature/image', checkSignatureRole, async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT processed_file FROM user_signatures WHERE employee_id = ? AND status = 'Active' ORDER BY id DESC LIMIT 1",
      [req.user.employee_id]
    );
    if (!rows.length) return res.status(404).json({ error: 'No active signature found' });
    const filePath = resolveSignaturePath(rows[0].processed_file);
    if (!filePath) return res.status(404).json({ error: 'Signature file missing' });

    res.set('Content-Type', 'image/png');
    res.set('Cache-Control', 'private, no-store');
    if (typeof res.sendFile === 'function') {
      return res.sendFile(path.resolve(filePath));
    }
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error('signature image error:', err);
    res.status(500).json({ error: 'Failed to retrieve signature image' });
  }
});

// POST /api/account/signature/preview
router.post('/signature/preview', checkSignatureRole, upload.single('signature'), async (req, res) => {
  try {
    let buf = req.file?.buffer;
    if (!buf && req.body?.image_base64) {
      buf = Buffer.from(req.body.image_base64.replace(/^data:image\/\w+;base64,/, ''), 'base64');
    }
    if (!buf) {
      return res.status(400).json({ error: 'No file uploaded. Please upload a photo or scan of your signature.' });
    }

    const threshold = req.body.threshold ? parseFloat(req.body.threshold) : undefined;
    const thickness = req.body.thickness ? parseFloat(req.body.thickness) : undefined;
    const darkness = req.body.darkness ? parseFloat(req.body.darkness) : undefined;
    const inkColor = req.body.inkColor || '#1b2a4a';

    const processed = await processSignature(buf, {
      threshold,
      thickness,
      darkness,
      inkColor,
    });

    const base64 = `data:image/png;base64,${processed.buffer.toString('base64')}`;
    res.json({
      previewBase64: base64,
      width: processed.width,
      height: processed.height,
      inkColor: processed.inkColor,
      stats: processed.stats,
    });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Signature processing failed' });
  }
});

// POST /api/account/signature - Save signature
router.post('/signature', checkSignatureRole, upload.single('signature'), async (req, res) => {
  try {
    let buf = req.file?.buffer;
    if (!buf && req.body?.image_base64) {
      buf = Buffer.from(req.body.image_base64.replace(/^data:image\/\w+;base64,/, ''), 'base64');
    }
    if (!buf) {
      return res.status(400).json({ error: 'No signature file uploaded.' });
    }

    const { password, inkColor, threshold, thickness, darkness } = req.body || {};
    if (!password) {
      return res.status(400).json({ error: 'Password re-entry is required to save your signature.' });
    }

    const e = await me(req);
    const validPw = await bcrypt.compare(String(password), e.password);
    if (!validPw) {
      return res.status(401).json({ error: 'Incorrect password. Signature was not saved.' });
    }

    // Rate limit: 5 uploads per day
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
    const [recentUploads] = await db.query(
      'SELECT COUNT(*) AS n FROM user_signatures WHERE employee_id = ? AND created_at > ?',
      [e.employee_id, oneDayAgo]
    );
    if (Number(recentUploads[0].n) >= 5) {
      return res.status(429).json({ error: 'Daily limit reached: you can upload at most 5 signatures per day.' });
    }

    const processed = await processSignature(buf, {
      threshold: threshold ? parseFloat(threshold) : undefined,
      thickness: thickness ? parseFloat(thickness) : undefined,
      darkness: darkness ? parseFloat(darkness) : undefined,
      inkColor: inkColor || '#1b2a4a',
    });

    const mime = sniffMime(buf) || 'png';
    const uuid = crypto.randomUUID();
    const origFilename = `${uuid}_orig.${mime === 'jpeg' ? 'jpg' : mime}`;
    const procFilename = `${uuid}_proc.png`;

    fs.writeFileSync(path.join(SIGNATURES_DIR, origFilename), buf);
    fs.writeFileSync(path.join(SIGNATURES_DIR, procFilename), processed.buffer);

    // Get max version for this employee
    const [maxVerRow] = await db.query(
      'SELECT MAX(version) AS max_v FROM user_signatures WHERE employee_id = ?',
      [e.employee_id]
    );
    const nextVer = (Number(maxVerRow[0].max_v) || 0) + 1;

    // Mark previous active signatures as Replaced
    await db.query(
      "UPDATE user_signatures SET status = 'Replaced' WHERE employee_id = ? AND status = 'Active'",
      [e.employee_id]
    );

    const [ins] = await db.query(
      "INSERT INTO user_signatures (employee_id, version, processed_file, original_file, sha256, width, height, ink_color, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Active')",
      [e.employee_id, nextVer, procFilename, origFilename, processed.sha256, processed.width, processed.height, processed.inkColor]
    );

    console.log(`[AUDIT] Signature saved for employee ${e.employee_id} (version ${nextVer}, record ${ins.insertId})`);

    res.status(201).json({
      message: 'Signature saved successfully.',
      signature: {
        id: ins.insertId,
        version: nextVer,
        ink_color: processed.inkColor,
        width: processed.width,
        height: processed.height,
        status: 'Active',
      },
    });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to save signature' });
  }
});

// DELETE /api/account/signature - Remove signature
router.delete('/signature', checkSignatureRole, async (req, res) => {
  try {
    const { password } = req.body || {};
    if (!password) {
      return res.status(400).json({ error: 'Password re-entry is required to remove your signature.' });
    }
    const e = await me(req);
    const validPw = await bcrypt.compare(String(password), e.password);
    if (!validPw) {
      return res.status(401).json({ error: 'Incorrect password.' });
    }

    await db.query(
      "UPDATE user_signatures SET status = 'Replaced' WHERE employee_id = ? AND status = 'Active'",
      [e.employee_id]
    );

    console.log(`[AUDIT] Signature removed by employee ${e.employee_id}`);
    res.json({ message: 'Signature removed successfully.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to remove signature' });
  }
});

// POST /api/account/signature/revoke (ADMIN/MASTER only)
router.post('/signature/revoke', async (req, res) => {
  try {
    if (!['ADMIN', 'MASTER'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Only an Administrator can revoke signatures.' });
    }
    const { signature_id, reason } = req.body || {};
    if (!signature_id) return res.status(400).json({ error: 'signature_id is required' });
    if (!reason || !String(reason).trim()) return res.status(400).json({ error: 'Revocation reason is required.' });

    await db.query(
      "UPDATE user_signatures SET status = 'Revoked', revoked_reason = ? WHERE id = ?",
      [String(reason).trim(), signature_id]
    );

    console.log(`[AUDIT] Signature ID ${signature_id} revoked by ADMIN ${req.user.employee_id}: ${reason}`);
    res.json({ message: 'Signature revoked successfully.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to revoke signature' });
  }
});

// GET /api/account/signature/original/:id (Owner or ADMIN only)
router.get('/signature/original/:id', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM user_signatures WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Signature record not found' });
    const sig = rows[0];

    const isOwner = sig.employee_id === req.user.employee_id;
    const isAdmin = ['ADMIN', 'MASTER'].includes(req.user.role);
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'Access denied: only the owner or an administrator can view original scans.' });
    }

    const filePath = path.join(SIGNATURES_DIR, sig.original_file);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Original file not found.' });

    const ext = path.extname(sig.original_file).toLowerCase();
    const contentType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    res.set('Content-Type', contentType);
    res.set('Cache-Control', 'private, no-store');
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch original file' });
  }
});

module.exports = router;
