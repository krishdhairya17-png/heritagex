const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { verifyToken } = require('../middleware/authMiddleware');
const { SCHEDULES, isSchedule } = require('../config/schedules');
const { canRecord, SCHEDULE_ROLES } = require('../config/permissions');
const { shopBySlug, HOME_SHED, WORKSHOP_CW } = require('../config/shops');
const { collectDefects, raiseDefect } = require('../lib/defects');
const { ymd, parseJson } = require('../lib/helpers');

router.use(verifyToken);

const STATES = ['ok', 'defect', 'na'];
const SHOP_OF_ROLE = { SSE_CW_SHED: HOME_SHED, SSE_CW_WS: WORKSHOP_CW };

// GET /api/examinations?coach_id=&schedule=&limit=
router.get('/', async (req, res) => {
  try {
    let sql = `SELECT e.id, e.sheet_no, e.coach_id, c.coach_number, e.schedule, e.examined_on, e.shop_slug, e.shop_name, e.examiner_name, e.examiner_role,
                      e.fit, e.defects_count, e.remarks, e.visit_id, e.created_at,
                      (SELECT COUNT(*) FROM coach_defects d WHERE d.examination_id = e.id AND d.status <> 'Rectified') AS open_defects
               FROM coach_examinations e JOIN coaches c ON e.coach_id = c.id WHERE 1 = 1`;
    const params = [];
    if (req.query.coach_id) { sql += ' AND e.coach_id = ?'; params.push(req.query.coach_id); }
    if (req.query.schedule) { sql += ' AND e.schedule = ?'; params.push(req.query.schedule); }
    if (req.query.shop) { sql += ' AND e.shop_slug = ?'; params.push(req.query.shop); }
    sql += ' ORDER BY e.examined_on DESC, e.id DESC LIMIT ?';
    params.push(Math.min(Number(req.query.limit) || 100, 500));
    const [rows] = await db.query(sql, params);
    res.json(rows.map((r) => ({ ...r, fit: !!r.fit, open_defects: Number(r.open_defects) })));
  } catch (error) {
    console.error('Error listing examinations:', error);
    res.status(500).json({ error: 'Failed to list examinations' });
  }
});

// GET /api/examinations/:id - the full check sheet with the live status of every defect raised on it
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT e.*, c.coach_number FROM coach_examinations e JOIN coaches c ON e.coach_id = c.id WHERE e.id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Check sheet not found' });
    const e = rows[0];
    const [defects] = await db.query('SELECT * FROM coach_defects WHERE examination_id = ? ORDER BY id', [e.id]);
    res.json({ ...e, fit: !!e.fit, sections: parseJson(e.sections, []), defects });
  } catch (error) {
    console.error('Error fetching examination:', error);
    res.status(500).json({ error: 'Failed to fetch the check sheet' });
  }
});

// POST /api/examinations - record a Daily / A / B / C (running shed) or MOH / POH (workshop) check sheet
router.post('/', async (req, res) => {
  const { coach_id, schedule, remarks = '', sections } = req.body;
  if (!isSchedule(schedule)) return res.status(400).json({ error: 'Unknown schedule' });
  if (!canRecord(req.user.role, schedule)) {
    const who = SCHEDULE_ROLES[schedule].includes('SSE_CW_SHED') ? 'the SSE of C&W/TDH (running shed)' : 'the SSE of the Carriage & Wagon Shop/TDH (workshop)';
    return res.status(403).json({ error: `${SCHEDULES[schedule].short} examinations are recorded only by ${who}.` });
  }
  if (!Array.isArray(sections) || !sections.length) return res.status(400).json({ error: 'The check sheet has no items.' });
  for (const sec of sections) {
    if (!Array.isArray(sec.items) || !sec.items.length) return res.status(400).json({ error: `Section "${sec.title}" has no items.` });
    if (sec.items.some((it) => !STATES.includes(it.state))) return res.status(400).json({ error: `Answer every item in "${sec.title}" (OK, Defect or N/A).` });
  }
  const { items: defectItems, errors } = collectDefects(sections);
  if (errors.length) return res.status(400).json({ error: errors[0], errors });

  const [coachRows] = await db.query('SELECT id, coach_number, status FROM coaches WHERE id = ?', [coach_id]);
  if (!coachRows.length) return res.status(404).json({ error: 'Coach not found' });
  const coach = coachRows[0];
  const [visits] = await db.query("SELECT id, visit_type, accepted_on FROM workshop_visits WHERE coach_id = ? AND status <> 'COMPLETED'", [coach.id]);
  const visit = visits[0] || null;
  if (['daily', 'A', 'B', 'C'].includes(schedule) && visit) return res.status(409).json({ error: `Coach ${coach.coach_number} is in the workshop on a ${visit.visit_type} visit; running-shed examinations cannot be recorded now.` });
  if (['MOH', 'POH'].includes(schedule)) {
    if (!visit || !visit.accepted_on) return res.status(409).json({ error: `Coach ${coach.coach_number} has not been accepted into the workshop. Complete the incoming register first.` });
    if (visit.visit_type !== schedule) return res.status(409).json({ error: `Coach ${coach.coach_number} is on a ${visit.visit_type} visit, not ${schedule}.` });
  }

  const shop = shopBySlug(SHOP_OF_ROLE[req.user.role]);
  const today = ymd();
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [ins] = await conn.query(
      `INSERT INTO coach_examinations (sheet_no, coach_id, schedule, examined_on, shop_slug, shop_name, examiner_id, examiner_name, examiner_role, fit, defects_count, remarks, sections, visit_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [`TMP-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, coach.id, schedule, today, shop.slug, shop.name, req.user.id, req.user.name, req.user.role,
        defectItems.length === 0 ? 1 : 0, defectItems.length, String(remarks).slice(0, 2000), '[]', ['MOH', 'POH'].includes(schedule) && visit ? visit.id : null]);
    const examId = ins.insertId;
    const sheetNo = `CS-${today.replace(/-/g, '')}-${String(examId).padStart(4, '0')}`;
    const raised = [];
    // Raise defects in checklist order and remember the id on the stored sheet so the sheet can show the live fix status.
    let k = 0;
    const stored = [];
    for (const sec of sections) {
      const outItems = [];
      for (const it of sec.items) {
        const out = { text: it.text, state: it.state, remark: it.remark || '' };
        if (it.state === 'defect') {
          const r = await raiseDefect(conn, { coach, user: req.user, fromShop: shop, schedule, examinationId: examId, visitId: visit ? visit.id : null, defect: defectItems[k++] });
          raised.push(r);
          out.defect = { defect_id: r.defect_id, memo_number: r.memo_number, shop_slug: it.defect.shop_slug, shop_name: r.shop, severity: r.severity };
        }
        outItems.push(out);
      }
      stored.push({ title: sec.title, items: outItems });
    }
    await conn.query('UPDATE coach_examinations SET sheet_no = ?, sections = ? WHERE id = ?', [sheetNo, JSON.stringify(stored), examId]);
    await conn.commit();
    res.status(201).json({
      id: examId, sheet_no: sheetNo, coach_number: coach.coach_number, schedule, fit: raised.length === 0, defects: raised,
      message: raised.length ? `Check sheet saved. ${raised.length} defect memo(s) sent to the responsible shops.` : 'Check sheet saved - certificate of fitness recorded.',
    });
  } catch (error) {
    await conn.rollback();
    console.error('Error recording examination:', error);
    res.status(500).json({ error: 'Failed to record the check sheet' });
  } finally {
    conn.release();
  }
});

module.exports = router;
