const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');
const { CALENDAR_PUBLISHERS } = require('../config/permissions');
const { parseJson, monthKey, ymd } = require('../lib/helpers');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

// The calendar PDF is kept on the server (uploads/calendars + a calendar_files row) so every signed-in user can open it.
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'calendars');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const upload = multer({
  storage: multer.diskStorage({ destination: UPLOAD_DIR, filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}.pdf`) }),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => (file.mimetype === 'application/pdf' ? cb(null, true) : cb(new Error('Only PDF files are allowed'))),
}).single('file');
const fileMeta = (r) => ({ id: r.id, name: r.original_name, size: r.size_bytes, url: `/api/calendar/files/${r.id}`, backend: true });

router.use(verifyToken);

const shape = (r) => ({
  monthKey: r.month_key, year: r.year, month: r.month,
  weeklyOff: parseJson(r.weekly_off, [0]), holidays: parseJson(r.holidays, []),
  file: parseJson(r.file_json, null),
  uploadedBy: r.published_by_name, uploadedByRole: r.published_by_role, uploadedAt: r.published_at,
});

// GET /api/calendar - every published month (readable by all signed-in staff)
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM work_calendars ORDER BY month_key ASC');
    res.json(Object.fromEntries(rows.map((r) => [r.month_key, shape(r)])));
  } catch (error) {
    console.error('Error fetching calendars:', error);
    res.status(500).json({ error: 'Failed to fetch working calendars' });
  }
});

// POST /api/calendar/files - multipart field "file" (PDF, max 10 MB). IC/TDH only.
router.post('/files', requireRole(...CALENDAR_PUBLISHERS), (req, res) => {
  upload(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'The PDF is larger than 10 MB' : err.message });
    if (!req.file) return res.status(400).json({ error: 'Attach a PDF in the "file" field' });
    try {
      const head = Buffer.alloc(5); const fd = fs.openSync(req.file.path, 'r'); fs.readSync(fd, head, 0, 5, 0); fs.closeSync(fd);
      if (head.toString('latin1') !== '%PDF-') { fs.unlinkSync(req.file.path); return res.status(400).json({ error: 'That file is not a valid PDF' }); }
      const [r] = await db.query('INSERT INTO calendar_files (month_key, original_name, mime_type, size_bytes, stored_name, uploaded_by_id, uploaded_by_name) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [req.body.monthKey || null, String(req.file.originalname).slice(0, 255), 'application/pdf', req.file.size, req.file.filename, req.user.id, req.user.name]);
      const [rows] = await db.query('SELECT * FROM calendar_files WHERE id = ?', [r.insertId]);
      res.status(201).json(fileMeta(rows[0]));
    } catch (error) {
      console.error('Error storing calendar PDF:', error);
      res.status(500).json({ error: 'Failed to store the calendar PDF' });
    }
  });
});

// GET /api/calendar/files/:id - any signed-in user can open the stored PDF
router.get('/files/:id', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM calendar_files WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Calendar PDF not found' });
    const full = path.join(UPLOAD_DIR, path.basename(rows[0].stored_name));
    if (!fs.existsSync(full)) return res.status(404).json({ error: 'The stored PDF file is missing on the server' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${String(rows[0].original_name).replace(/[^\w.\- ]/g, '_')}"`);
    res.sendFile(full);
  } catch (error) {
    console.error('Error reading calendar PDF:', error);
    res.status(500).json({ error: 'Failed to read the calendar PDF' });
  }
});

// PUT /api/calendar/:monthKey - weekly offs, holidays and the calendar PDF. IC/TDH only.
router.put('/:monthKey', requireRole(...CALENDAR_PUBLISHERS), async (req, res) => {
  try {
    const key = req.params.monthKey;
    const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(key);
    if (!m) return res.status(400).json({ error: 'monthKey must look like 2026-10' });
    const year = Number(m[1]); const month = Number(m[2]);
    const weeklyOff = Array.isArray(req.body.weeklyOff) ? req.body.weeklyOff : [0];
    if (!weeklyOff.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) return res.status(400).json({ error: 'weeklyOff must be weekday numbers 0-6' });
    const holidays = Array.isArray(req.body.holidays) ? req.body.holidays : [];
    for (const h of holidays) {
      if (!h || !/^\d{4}-\d{2}-\d{2}$/.test(h.date || '') || h.date.slice(0, 7) !== key) return res.status(400).json({ error: `Holiday ${h && h.date} is not inside ${key}` });
    }
    const clean = holidays.map((h) => ({ date: h.date, name: String(h.name || 'Holiday').slice(0, 80) }));
    const [existing] = await db.query('SELECT id, file_json FROM work_calendars WHERE month_key = ?', [key]);
    let fileJson = existing[0]?.file_json || null;
    if (req.body.file) {
      const [fr] = await db.query('SELECT * FROM calendar_files WHERE id = ?', [req.body.file.id]);
      if (!fr.length) return res.status(400).json({ error: 'Upload the calendar PDF to the server first (POST /api/calendar/files)' });
      fileJson = JSON.stringify(fileMeta(fr[0]));
    }
    if (existing.length) {
      await db.query(
        `UPDATE work_calendars SET weekly_off = ?, holidays = ?, file_json = ?, published_by_id = ?, published_by_name = ?, published_by_role = ?, published_at = CURRENT_TIMESTAMP WHERE month_key = ?`,
        [JSON.stringify(weeklyOff), JSON.stringify(clean), fileJson, req.user.id, req.user.name, req.user.role, key]);
    } else {
      await db.query(
        `INSERT INTO work_calendars (month_key, year, month, weekly_off, holidays, file_json, published_by_id, published_by_name, published_by_role) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [key, year, month, JSON.stringify(weeklyOff), JSON.stringify(clean), fileJson, req.user.id, req.user.name, req.user.role]);
    }
    const [rows] = await db.query('SELECT * FROM work_calendars WHERE month_key = ?', [key]);
    res.json(shape(rows[0]));
  } catch (error) {
    console.error('Error publishing calendar:', error);
    res.status(500).json({ error: 'Failed to publish the working calendar' });
  }
});

module.exports = router;
