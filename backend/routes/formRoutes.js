/**
 * Annexure 3 forms: Weekly Cleaning Schedule (s3002), Wheel Pressing Record (s3016/3017) and the
 * Individual Carriage Repair Book (s3001/3013-3015). The Certificate of Fitness (s3008) is print-only in the frontend.
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { verifyToken } = require('../middleware/authMiddleware');
const { isYmd, parseJson } = require('../lib/helpers');

router.use(verifyToken);
const TYPES = {
  cleaning:       { roles: ['SSE_CW_SHED', 'SSE_CW_WS'], needsCoach: true,  required: [] },
  wheel_pressing: { roles: ['SSE_CW_WS'],               needsCoach: true,  required: ['wheel_no', 'axle_no'] }, // kept at Tindharia Workshops
  repair_book:    { roles: ['SSE_CW_SHED', 'SSE_CW_WS'], needsCoach: true,  required: ['work_done'] },          // home depot, travels with the coach
};
const shape = (r) => ({ id: r.id, form_type: r.form_type, coach_id: r.coach_id, record_date: String(r.record_date).slice(0, 10), data: parseJson(r.data, {}), created_by_name: r.created_by_name, created_by_role: r.created_by_role, created_at: r.created_at });

router.get('/', async (req, res) => {
  try {
    let sql = 'SELECT * FROM annexure3_records WHERE 1 = 1'; const p = [];
    if (req.query.type) { sql += ' AND form_type = ?'; p.push(req.query.type); }
    if (req.query.coach_id) { sql += ' AND coach_id = ?'; p.push(req.query.coach_id); }
    sql += ' ORDER BY record_date DESC, id DESC LIMIT ?'; p.push(Math.min(Number(req.query.limit) || 100, 500));
    const [rows] = await db.query(sql, p);
    res.json(rows.map(shape));
  } catch (e) { console.error('forms list:', e); res.status(500).json({ error: 'Failed to load forms' }); }
});

router.post('/', async (req, res) => {
  try {
    const b = req.body || {}; const def = TYPES[b.form_type];
    if (!def) return res.status(400).json({ error: `form_type must be one of ${Object.keys(TYPES).join(', ')}` });
    if (!def.roles.includes(req.user.role)) return res.status(403).json({ error: `Only ${def.roles.join(' / ')} may record this form` });
    if (!isYmd(b.record_date)) return res.status(400).json({ error: 'record_date must be YYYY-MM-DD' });
    const data = b.data && typeof b.data === 'object' ? b.data : {};
    const missing = def.required.filter((k) => !String(data[k] || '').trim());
    if (missing.length) return res.status(400).json({ error: `Missing: ${missing.join(', ')}` });
    const [c] = await db.query('SELECT id FROM coaches WHERE id = ?', [b.coach_id]);
    if (!c.length) return res.status(404).json({ error: 'Coach not found' });
    const [r] = await db.query('INSERT INTO annexure3_records (form_type, coach_id, record_date, data, created_by_id, created_by_name, created_by_role) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [b.form_type, c[0].id, b.record_date, JSON.stringify(data), req.user.id, req.user.name, req.user.role]);
    const [row] = await db.query('SELECT * FROM annexure3_records WHERE id = ?', [r.insertId]);
    res.status(201).json(shape(row[0]));
  } catch (e) { console.error('forms create:', e); res.status(500).json({ error: 'Failed to save the form' }); }
});

// GET /api/forms/repair-book/:coachId - one chronological history for the coach: hand-written book entries
// plus every check sheet (cross-referenced by sheet no.), defect, workshop visit and extension.
router.get('/repair-book/:coachId', async (req, res) => {
  try {
    const id = req.params.coachId;
    const [coach] = await db.query('SELECT id, coach_number, coach_type, built_year FROM coaches WHERE id = ?', [id]);
    if (!coach.length) return res.status(404).json({ error: 'Coach not found' });
    const [book] = await db.query("SELECT * FROM annexure3_records WHERE coach_id = ? AND form_type = 'repair_book'", [id]);
    const [exams] = await db.query('SELECT id, sheet_no, schedule, examined_on, shop_name, examiner_name, fit, defects_count FROM coach_examinations WHERE coach_id = ?', [id]);
    const [defects] = await db.query('SELECT id, description, assigned_shop_name, status, memo_number, created_at, rectified_at FROM coach_defects WHERE coach_id = ?', [id]);
    const [visits] = await db.query('SELECT id, visit_no, visit_type, status, arrival_date, completed_on FROM workshop_visits WHERE coach_id = ?', [id]);
    const [exts] = await db.query('SELECT id, schedule, ext_no, new_due, adme_letter_no, created_at FROM coach_extensions WHERE coach_id = ?', [id]);
    const d10 = (v) => String(v || '').slice(0, 10);
    const entries = [
      ...book.map((r) => ({ date: d10(r.record_date), kind: 'Book entry', ref: null, text: parseJson(r.data, {}).work_done, by: r.created_by_name, data: parseJson(r.data, {}) })),
      ...exams.map((e) => ({ date: d10(e.examined_on), kind: `${e.schedule} examination`, ref: e.sheet_no, text: `${e.fit ? 'Fit' : 'Not fit'} - ${e.defects_count} defect(s) - ${e.shop_name}`, by: e.examiner_name })),
      ...defects.map((d) => ({ date: d10(d.created_at), kind: 'Defect', ref: d.memo_number, text: `${d.description} -> ${d.assigned_shop_name} (${d.status})`, by: null })),
      ...visits.map((v) => ({ date: d10(v.arrival_date), kind: `${v.visit_type} visit`, ref: v.visit_no, text: `${v.status}${v.completed_on ? `, completed ${d10(v.completed_on)}` : ''}`, by: null })),
      ...exts.map((x) => ({ date: d10(x.created_at), kind: `${x.schedule} extension ${x.ext_no}`, ref: x.adme_letter_no, text: `Extended to ${d10(x.new_due)} with ADME permission`, by: null })),
    ].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    res.json({ coach: coach[0], entries });
  } catch (e) { console.error('repair book:', e); res.status(500).json({ error: 'Failed to build the repair book' }); }
});

module.exports = router;
