const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { verifyToken } = require('../middleware/authMiddleware');
const { shopBySlug, HOME_SHED, WORKSHOP_CW } = require('../config/shops');
const { lastExaminations, allScheduleStatuses, serviceStatus, extensionMonths } = require('../lib/passport');
const { loadCalendars, workingDaysBetween } = require('../lib/workingDays');
const { parseJson, ymd } = require('../lib/helpers');

router.use(verifyToken);

// GET /api/passport - one-line status for every coach (fleet overview)
router.get('/', async (req, res) => {
  try {
    const [coaches] = await db.query('SELECT * FROM coaches ORDER BY id ASC');
    const last = await lastExaminations();
    const extMap = await extensionMonths(coaches.map((c) => c.id), last);
    const [defects] = await db.query("SELECT coach_id, COUNT(*) AS n, SUM(CASE WHEN severity = 'Critical' THEN 1 ELSE 0 END) AS critical FROM coach_defects WHERE status <> 'Rectified' GROUP BY coach_id");
    const dmap = Object.fromEntries(defects.map((d) => [d.coach_id, { open: Number(d.n), critical: Number(d.critical || 0) }]));
    const [visits] = await db.query("SELECT coach_id, visit_type, status FROM workshop_visits WHERE status <> 'COMPLETED'");
    const vmap = Object.fromEntries(visits.map((v) => [v.coach_id, v]));
    res.json(coaches.map((c) => {
      const schedules = allScheduleStatuses(last[c.id] || {}, undefined, extMap[c.id] || {});
      const d = dmap[c.id] || { open: 0, critical: 0 };
      const isStatic = String(c.status).startsWith('STATIC');
      return {
        coach_id: c.id, coach_number: c.coach_number, coach_type: c.coach_type, built_year: c.built_year, is_heritage: !!c.is_heritage, status: c.status,
        service_status: isStatic ? 'STATIC' : serviceStatus(schedules, { inWorkshop: !!vmap[c.id], openDefects: d.open, criticalOpen: d.critical }),
        open_defects: d.open, location: vmap[c.id] ? 'Tindharia Workshop' : (isStatic ? 'Static (restaurant)' : 'C&W / TDH running shed'),
        visit: vmap[c.id] || null,
        last: Object.fromEntries(schedules.map((s) => [s.id, s.last_on])),
        worst: schedules.find((s) => s.status === 'barred')?.id || schedules.find((s) => s.status === 'overdue')?.id || null,
      };
    }));
  } catch (error) {
    console.error('Error building passport overview:', error);
    res.status(500).json({ error: 'Failed to build the coach passport overview' });
  }
});

// GET /api/passport/:coachId - the live passport of one coach
router.get('/:coachId', async (req, res) => {
  try {
    const [coachRows] = await db.query('SELECT * FROM coaches WHERE id = ?', [req.params.coachId]);
    if (!coachRows.length) return res.status(404).json({ error: 'Coach not found' });
    const c = coachRows[0];
    const today = ymd();
    const last = (await lastExaminations([c.id]))[c.id] || {};
    const extMap = await extensionMonths([c.id], { [c.id]: last });
    const schedules = allScheduleStatuses(last, today, extMap[c.id] || {});

    const [defects] = await db.query(
      `SELECT d.*, m.status AS memo_status FROM coach_defects d LEFT JOIN inter_shop_memos m ON d.memo_id = m.id WHERE d.coach_id = ? ORDER BY d.id DESC LIMIT 200`, [c.id]);
    const openDefects = defects.filter((d) => d.status !== 'Rectified');
    const [exams] = await db.query(
      `SELECT id, sheet_no, schedule, examined_on, shop_name, examiner_name, fit, defects_count, visit_id FROM coach_examinations WHERE coach_id = ? ORDER BY examined_on DESC, id DESC LIMIT 40`, [c.id]);
    const [visits] = await db.query('SELECT * FROM workshop_visits WHERE coach_id = ? ORDER BY id DESC LIMIT 10', [c.id]);
    const [memos] = await db.query(
      `SELECT id, memo_number, sender_shop_name, receiver_shop_name, component_name, work_required, priority, status, created_at, completed_at, defect_id
       FROM inter_shop_memos WHERE coach_id = ? ORDER BY id DESC LIMIT 60`, [c.id]);
    const [assign] = await db.query("SELECT * FROM coach_shop_assignments WHERE coach_id = ? AND status = 'Active' ORDER BY id DESC", [c.id]);

    const active = visits.find((v) => v.status !== 'COMPLETED') || null;
    let location = { shop_slug: HOME_SHED, label: 'C&W / TDH (Running Shed)', note: 'In service' };
    if (String(c.status).startsWith('STATIC')) location = { shop_slug: null, label: String(c.status).replace('STATIC_RESTAURANT_', 'Static restaurant - '), note: 'Not in running service' };
    else if (active) location = { shop_slug: WORKSHOP_CW, label: 'Tindharia Workshop', note: `${active.visit_type} visit ${active.visit_no}` };

    let visitView = null;
    if (active) {
      const calendars = await loadCalendars();
      visitView = {
        id: active.id, visit_no: active.visit_no, visit_type: active.visit_type, status: active.status, arrival_date: active.arrival_date, accepted_on: active.accepted_on,
        target_date: active.target_date, allowance_days: active.allowance_days,
        working_days_used: active.accepted_on ? workingDaysBetween(active.accepted_on, today, calendars) : 0,
      };
    }
    const [extRows] = await db.query('SELECT id, schedule, ext_no, months, previous_due, new_due, adme_name, adme_letter_no, adme_letter_date, created_at FROM coach_extensions WHERE coach_id = ? ORDER BY id DESC', [c.id]);

    // Paint History (§3.13)
    const [paintJobs] = await db.query(`
      SELECT pj.*, cm.return_date, cm.drawing_ref, cm.class_code, cm.tare_weight_t, cm.carrying_capacity_t
      FROM paint_jobs pj
      LEFT JOIN coach_markings cm ON cm.job_id = pj.id OR cm.coach_id = pj.coach_id
      WHERE pj.coach_id = ?
      ORDER BY pj.id DESC LIMIT 10
    `, [c.id]);

    const lastAJob = paintJobs.find((j) => j.procedure_type === 'A' && (j.completed_at || j.started_at));
    let nextADueWindow = null;
    if (lastAJob) {
      const baseDate = new Date(lastAJob.completed_at || lastAJob.started_at);
      const earlyDate = new Date(baseDate.getFullYear(), baseDate.getMonth() + 48, 1);
      const lateDate = new Date(baseDate.getFullYear(), baseDate.getMonth() + 54, 1);
      nextADueWindow = {
        from: `${String(earlyDate.getMonth() + 1).padStart(2, '0')}/${earlyDate.getFullYear()}`,
        to: `${String(lateDate.getMonth() + 1).padStart(2, '0')}/${lateDate.getFullYear()}`,
        last_a_date: baseDate.toISOString().slice(0, 10)
      };
    }

    const critical = openDefects.filter((d) => d.severity === 'Critical').length;
    const service = String(c.status).startsWith('STATIC') ? 'STATIC' : serviceStatus(schedules, { inWorkshop: !!active, openDefects: openDefects.length, criticalOpen: critical });
    const byId = Object.fromEntries(schedules.map((s) => [s.id, s]));
    res.json({
      generated_at: new Date().toISOString(),
      coach: {
        id: c.id, coach_number: c.coach_number, coach_type: c.coach_type, built_year: c.built_year, built_at: c.built_at, brake_type: c.brake_type,
        bearing_type: c.bearing_type, seating_capacity: c.seating_capacity, is_heritage: !!c.is_heritage, heritage_listed: !!c.heritage_listed, unesco_permission_ref: c.unesco_permission_ref, status: c.status, notes: c.notes,
      },
      service_status: service,
      location,
      active_visit: visitView,
      schedules,
      last_poh: byId.POH, last_moh: byId.MOH,
      open_defects: openDefects,
      rectified_defects: defects.filter((d) => d.status === 'Rectified').slice(0, 25),
      counts: { open_defects: openDefects.length, critical_open: critical, rectified: defects.filter((d) => d.status === 'Rectified').length, examinations: exams.length },
      examinations: exams.map((e) => ({ ...e, fit: !!e.fit })),
      visits: visits.map((v) => ({ id: v.id, visit_no: v.visit_no, visit_type: v.visit_type, status: v.status, arrival_date: v.arrival_date, accepted_on: v.accepted_on, completed_on: v.completed_on, target_date: v.target_date })),
      memos,
      extensions: extRows,
      holdings: assign.map((a) => ({ id: a.id, shop_slug: a.shop_slug, shop_name: shopBySlug(a.shop_slug)?.name || a.shop_slug, category: a.category, arrival_date: a.arrival_date, job_status: a.job_status })),
      paint_history: {
        jobs: paintJobs,
        next_a_due_window: nextADueWindow
      }
    });
  } catch (error) {
    console.error('Error building coach passport:', error);
    res.status(500).json({ error: 'Failed to build the coach passport' });
  }
});

module.exports = router;
