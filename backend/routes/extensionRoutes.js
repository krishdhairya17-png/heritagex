/**
 * MOH / POH extension - Annexure 2 s2001 and Annexure 3 s3001:
 *   MOH (Special Overhaul) may be extended by 3 months ONCE; POH by 3 months TWICE.
 *   Each extension needs the ADME's written permission AND an extra Schedule C examination.
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');
const { SCHEDULES } = require('../config/schedules');
const { lastExaminations, extensionMonths } = require('../lib/passport');
const { notifyShops } = require('../lib/notify');
const { isYmd, addDays, addMonths, ymd, parseJson } = require('../lib/helpers');

router.use(verifyToken);
const MAX = { MOH: 1, POH: 2 };
const MONTHS = 3;
const GRANTERS = ['SSE_CW_WS', 'IC_TDH']; // C&W Shop SSE records MOH/POH matters; IC/TDH may record the ADME's letter

const shape = (r) => ({ id: r.id, coach_id: r.coach_id, schedule: r.schedule, ext_no: r.ext_no, months: r.months, cycle_last_on: String(r.cycle_last_on).slice(0, 10),
  previous_due: String(r.previous_due).slice(0, 10), new_due: String(r.new_due).slice(0, 10), adme_name: r.adme_name, adme_letter_no: r.adme_letter_no,
  adme_letter_date: String(r.adme_letter_date).slice(0, 10), adme_letter_file: parseJson(r.adme_letter_file, null), reason: r.reason, schedule_c_exam_id: r.schedule_c_exam_id,
  granted_by_name: r.granted_by_name, created_at: r.created_at });

async function state(coachId) {
  const last = (await lastExaminations([coachId]))[coachId] || {};
  const ext = await extensionMonths([coachId], { [coachId]: last });
  const out = {};
  for (const s of ['MOH', 'POH']) {
    const used = Math.round(((ext[coachId] || {})[s] || 0) / MONTHS);
    out[s] = { last_on: last[s] || null, used, max: MAX[s], remaining: Math.max(0, MAX[s] - used), can_extend: Boolean(last[s]) && used < MAX[s] };
  }
  return { last, summary: out, ext };
}

// GET /api/extensions?coach_id=
router.get('/', async (req, res) => {
  try {
    if (!req.query.coach_id) return res.status(400).json({ error: 'coach_id is required' });
    const [rows] = await db.query('SELECT * FROM coach_extensions WHERE coach_id = ? ORDER BY id DESC', [req.query.coach_id]);
    const st = await state(Number(req.query.coach_id));
    const [cs] = await db.query("SELECT id, sheet_no, examined_on FROM coach_examinations WHERE coach_id = ? AND schedule = 'C' AND id NOT IN (SELECT schedule_c_exam_id FROM coach_extensions) ORDER BY examined_on DESC, id DESC LIMIT 20", [req.query.coach_id]);
    res.json({ extensions: rows.map(shape), eligibility: st.summary, unused_schedule_c: cs.map((c) => ({ id: c.id, sheet_no: c.sheet_no, examined_on: String(c.examined_on).slice(0, 10) })) });
  } catch (e) { console.error('extensions list:', e); res.status(500).json({ error: 'Failed to load extensions' }); }
});

// POST /api/extensions
router.post('/', requireRole(...GRANTERS), async (req, res) => {
  try {
    const b = req.body || {};
    const schedule = b.schedule;
    if (!MAX[schedule]) return res.status(400).json({ error: 'Only MOH and POH can be extended' });
    if (!String(b.adme_name || '').trim() || !String(b.adme_letter_no || '').trim() || !isYmd(b.adme_letter_date)) {
      return res.status(400).json({ error: "The ADME's written permission is required: give the ADME's name, the letter number and the letter date (YYYY-MM-DD)." });
    }
    if (b.adme_letter_date > ymd()) return res.status(400).json({ error: 'The ADME letter date cannot be in the future' });
    const [coach] = await db.query('SELECT id, coach_number FROM coaches WHERE id = ?', [b.coach_id]);
    if (!coach.length) return res.status(404).json({ error: 'Coach not found' });
    const st = await state(coach[0].id);
    const lastOn = st.last[schedule];
    if (!lastOn) return res.status(409).json({ error: `No completed ${schedule} is recorded for this coach, so there is no due date to extend` });
    const used = st.summary[schedule].used;
    if (used >= MAX[schedule]) return res.status(409).json({ error: `${schedule} can be extended ${MAX[schedule] === 1 ? 'once only' : 'twice only'} (Annexure 2 s2001); this coach has used ${used}` });
    const [ex] = await db.query("SELECT * FROM coach_examinations WHERE id = ? AND coach_id = ? AND schedule = 'C'", [b.schedule_c_exam_id, coach[0].id]);
    if (!ex.length) return res.status(400).json({ error: 'An extra Schedule C examination of this coach must be recorded first and selected here' });
    if (String(ex[0].examined_on).slice(0, 10) < lastOn) return res.status(400).json({ error: `That Schedule C is older than the last ${schedule} (${lastOn}); record a fresh one` });
    const [taken] = await db.query('SELECT id FROM coach_extensions WHERE schedule_c_exam_id = ?', [ex[0].id]);
    if (taken.length) return res.status(409).json({ error: 'That Schedule C has already been used for another extension - each extension needs its own extra Schedule C' });

    const baseDue = addDays(lastOn, SCHEDULES[schedule].intervalDays);
    const previousDue = addMonths(baseDue, used * MONTHS);
    const newDue = addMonths(previousDue, MONTHS);
    const [r] = await db.query(
      `INSERT INTO coach_extensions (coach_id, schedule, ext_no, months, cycle_last_on, previous_due, new_due, adme_name, adme_letter_no, adme_letter_date, adme_letter_file, reason, schedule_c_exam_id, granted_by_id, granted_by_name)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [coach[0].id, schedule, used + 1, MONTHS, lastOn, previousDue, newDue, String(b.adme_name).trim(), String(b.adme_letter_no).trim(), b.adme_letter_date,
        b.adme_letter_file ? JSON.stringify(b.adme_letter_file) : null, b.reason ? String(b.reason).slice(0, 500) : null, ex[0].id, req.user.id, req.user.name]);
    await notifyShops(db, ['administration', 'carriage-wagon', 'cw-tdh-shed', 'pco'], { type: 'extension', title: `Coach ${coach[0].coach_number}: ${schedule} extended by ${MONTHS} months (${used + 1} of ${MAX[schedule]})`, body: `New due date ${newDue}; ADME letter ${b.adme_letter_no}`, metadata: { coachId: coach[0].id, schedule } }, null, req.user.id);
    const [row] = await db.query('SELECT * FROM coach_extensions WHERE id = ?', [r.insertId]);
    res.status(201).json(shape(row[0]));
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'That Schedule C has already been used for an extension' });
    console.error('extension create:', e); res.status(500).json({ error: 'Failed to record the extension' });
  }
});

module.exports = router;
