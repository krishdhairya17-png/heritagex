const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { verifyToken, loadShopSlug } = require('../middleware/authMiddleware');
const { shopBySlug, HOME_SHED, WORKSHOP_CW } = require('../config/shops');
const { parseJson, ymd, isYmd } = require('../lib/helpers');
const { lastExaminations, allScheduleStatuses, serviceStatus, extensionMonths } = require('../lib/passport');

router.use(verifyToken);

const JOB_STATUS = ['Pending', 'In progress', 'Blocked', 'Completed'];
const CATEGORIES = ['Daily', 'Schedule A', 'Schedule B', 'Schedule C', 'MOH', 'POH', 'Repair'];
const OFFICIALS = ['ADMIN', 'IC_TDH'];

/**
 * Coaches whose PCO incoming entry was signed before the shop-hold rule existed (or by an older version) have no assignment row,
 * so the Carriage & Wagon Shop could not see them. Create the missing rows once, on read.
 */
async function backfillWorkshopAssignments() {
  const [visits] = await db.query(
    `SELECT v.* FROM workshop_visits v
      WHERE v.status <> 'COMPLETED'
        AND EXISTS (SELECT 1 FROM visit_signatures s WHERE s.visit_id = v.id AND s.step_key = 'in_pco')
        AND NOT EXISTS (SELECT 1 FROM coach_shop_assignments a WHERE a.visit_id = v.id)`);
  for (const v of visits) {
    const [ic] = await db.query("SELECT 1 FROM visit_signatures WHERE visit_id = ? AND step_key = 'in_ic'", [v.id]);
    await db.query(
      `INSERT INTO coach_shop_assignments (coach_id, shop_slug, category, arrival_date, job, job_status, steps, visit_id, received_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [v.coach_id, WORKSHOP_CW, v.visit_type, v.arrival_date || ymd(), `${v.visit_type} - ${v.visit_no}`, ic.length ? 'In progress' : 'Pending', JSON.stringify(require('../config/workflow').freshSteps()), v.id, 'PCO register']);
  }
}

async function mayActFor(user, slug) {
  if (OFFICIALS.includes(user.role)) return true;
  return (await loadShopSlug(user)) === slug;
}

const coachSummary = (c) => ({
  coach_id: c.id, coach_number: c.coach_number, coach_type: c.coach_type, built_year: c.built_year, built_at: c.built_at,
  brake_type: c.brake_type, bearing_type: c.bearing_type, seating_capacity: c.seating_capacity, is_heritage: !!c.is_heritage, status: c.status,
});

async function openDefectsByCoach() {
  const [rows] = await db.query("SELECT coach_id, COUNT(*) AS n, SUM(CASE WHEN severity = 'Critical' THEN 1 ELSE 0 END) AS critical FROM coach_defects WHERE status <> 'Rectified' GROUP BY coach_id");
  return Object.fromEntries(rows.map((r) => [r.coach_id, { open: Number(r.n), critical: Number(r.critical || 0) }]));
}

// GET /api/holding?shop=<slug> - every coach this shop currently holds or has work to do on.
router.get('/', async (req, res) => {
  try {
    const slug = req.query.shop;
    const shop = shopBySlug(slug);
    if (!shop) return res.status(400).json({ error: 'Unknown shop' });
    if (slug === WORKSHOP_CW) await backfillWorkshopAssignments();
    const defectCounts = await openDefectsByCoach();
    const [orders] = await db.query(
      `SELECT d.*, m.status AS memo_status FROM coach_defects d LEFT JOIN inter_shop_memos m ON d.memo_id = m.id
       WHERE d.assigned_shop_slug = ? AND d.status <> 'Rectified' ORDER BY d.id DESC`, [slug]);
    const ordersByCoach = {};
    orders.forEach((o) => { (ordersByCoach[o.coach_id] ||= []).push(o); });

    let held = [];
    if (slug === HOME_SHED) {
      // The running shed holds every in-service coach that is not out at the workshop on a MOH / POH visit.
      const [rows] = await db.query(
        "SELECT * FROM coaches WHERE status = 'ACTIVE' AND id NOT IN (SELECT coach_id FROM workshop_visits WHERE status <> 'COMPLETED') ORDER BY id ASC");
      const last = await lastExaminations();
      const extMap = await extensionMonths(rows.map((c) => c.id), last);
      held = rows.map((c) => ({ ...coachSummary(c), assignment: null, category: 'In service', schedules: allScheduleStatuses(last[c.id] || {}, undefined, extMap[c.id] || {}) }));
    } else {
      const [rows] = await db.query(
        `SELECT a.*, c.coach_number, c.coach_type, c.built_year, c.built_at, c.brake_type, c.bearing_type, c.seating_capacity, c.is_heritage, c.status AS coach_status, c.id AS cid
         FROM coach_shop_assignments a JOIN coaches c ON a.coach_id = c.id
         WHERE a.shop_slug = ? AND a.status = 'Active' ORDER BY a.id ASC`, [slug]);
      held = rows.map((a) => ({
        coach_id: a.cid, coach_number: a.coach_number, coach_type: a.coach_type, built_year: a.built_year, built_at: a.built_at, brake_type: a.brake_type,
        bearing_type: a.bearing_type, seating_capacity: a.seating_capacity, is_heritage: !!a.is_heritage, status: a.coach_status,
        category: a.category,
        assignment: { id: a.id, category: a.category, arrival_date: a.arrival_date, job: a.job, job_status: a.job_status, remarks: a.remarks, steps: parseJson(a.steps, null), visit_id: a.visit_id, received_by: a.received_by },
      }));
    }
    const heldIds = new Set(held.map((h) => h.coach_id));
    // Coaches not physically here but with open defect work orders for this shop.
    const extraIds = Object.keys(ordersByCoach).map(Number).filter((id) => !heldIds.has(id));
    let extra = [];
    if (extraIds.length) {
      const [rows] = await db.query(`SELECT * FROM coaches WHERE id IN (${extraIds.map(() => '?').join(', ')}) ORDER BY id`, extraIds);
      extra = rows.map((c) => ({ ...coachSummary(c), assignment: null, category: 'Work order only' }));
    }
    const coaches = [...held, ...extra].map((c) => ({
      ...c,
      open_defects: defectCounts[c.coach_id]?.open || 0,
      work_orders: (ordersByCoach[c.coach_id] || []).map((o) => ({
        id: o.id, memo_id: o.memo_id, memo_number: o.memo_number, status: o.status, severity: o.severity,
        section_title: o.section_title, item_text: o.item_text, description: o.description, raised_by_name: o.raised_by_name, created_at: o.created_at,
      })),
    }));
    res.json({ shop: { slug: shop.slug, name: shop.name, code: shop.code }, count: coaches.length, coaches });
  } catch (error) {
    console.error('Error fetching shop holding:', error);
    res.status(500).json({ error: 'Failed to fetch the coaches held by this shop' });
  }
});

// POST /api/holding - a shop receives a coach (not used for the running shed or the MOH/POH workshop, which are fed by the register)
router.post('/', async (req, res) => {
  try {
    const { shop_slug, coach_id, category = 'Repair', arrival_date, job } = req.body;
    const shop = shopBySlug(shop_slug);
    if (!shop || [HOME_SHED, WORKSHOP_CW].includes(shop.slug) || shop.kind !== 'repair') return res.status(400).json({ error: 'This shop cannot receive coaches directly. Coaches reach the C&W workshop through the MOH / POH incoming register.' });
    if (!(await mayActFor(req.user, shop.slug))) return res.status(403).json({ error: `Only ${shop.name} staff can receive a coach into this shop.` });
    if (!CATEGORIES.includes(category)) return res.status(400).json({ error: 'Unknown category' });
    const [coach] = await db.query('SELECT id, coach_number FROM coaches WHERE id = ?', [coach_id]);
    if (!coach.length) return res.status(404).json({ error: 'Coach not found' });
    const [dup] = await db.query("SELECT id FROM coach_shop_assignments WHERE coach_id = ? AND shop_slug = ? AND status = 'Active'", [coach_id, shop.slug]);
    if (dup.length) return res.status(409).json({ error: `Coach ${coach[0].coach_number} is already in ${shop.name}.` });
    const arrival = isYmd(arrival_date) ? arrival_date : ymd();
    const [r] = await db.query(
      `INSERT INTO coach_shop_assignments (coach_id, shop_slug, category, arrival_date, job, job_status, received_by) VALUES (?, ?, ?, ?, ?, 'Pending', ?)`,
      [coach_id, shop.slug, category, arrival, job || null, req.user.name]);
    res.status(201).json({ id: r.insertId, message: `Coach ${coach[0].coach_number} received into ${shop.name}` });
  } catch (error) {
    console.error('Error receiving coach:', error);
    res.status(500).json({ error: 'Failed to receive the coach' });
  }
});

async function loadAssignment(id) {
  const [rows] = await db.query('SELECT * FROM coach_shop_assignments WHERE id = ?', [id]);
  return rows[0] || null;
}

// PATCH /api/holding/:id - job status, remarks and workflow steps
router.patch('/:id', async (req, res) => {
  try {
    const a = await loadAssignment(req.params.id);
    if (!a) return res.status(404).json({ error: 'Assignment not found' });
    if (!(await mayActFor(req.user, a.shop_slug))) return res.status(403).json({ error: 'You can only update coaches held by your own shop.' });
    const sets = []; const params = [];
    if (req.body.job_status !== undefined) {
      if (!JOB_STATUS.includes(req.body.job_status)) return res.status(400).json({ error: 'Unknown job status' });
      sets.push('job_status = ?'); params.push(req.body.job_status);
    }
    if (req.body.remarks !== undefined) { sets.push('remarks = ?'); params.push(String(req.body.remarks).slice(0, 2000)); }
    if (req.body.job !== undefined) { sets.push('job = ?'); params.push(String(req.body.job).slice(0, 500)); }
    if (req.body.steps !== undefined) {
      if (!Array.isArray(req.body.steps) || req.body.steps.some((s) => !JOB_STATUS.includes(s.status))) return res.status(400).json({ error: 'Invalid workflow steps' });
      sets.push('steps = ?'); params.push(JSON.stringify(req.body.steps.map((s) => ({ id: s.id, label: s.label, status: s.status, remarks: String(s.remarks || '').slice(0, 500) }))));
    }
    if (!sets.length) return res.status(400).json({ error: 'Nothing to update' });
    await db.query(`UPDATE coach_shop_assignments SET ${sets.join(', ')} WHERE id = ?`, [...params, a.id]);
    res.json({ message: 'Updated' });
  } catch (error) {
    console.error('Error updating assignment:', error);
    res.status(500).json({ error: 'Failed to update the coach' });
  }
});

// DELETE /api/holding/:id - release the coach from the shop
router.delete('/:id', async (req, res) => {
  try {
    const a = await loadAssignment(req.params.id);
    if (!a) return res.status(404).json({ error: 'Assignment not found' });
    if (!(await mayActFor(req.user, a.shop_slug))) return res.status(403).json({ error: 'You can only release coaches held by your own shop.' });
    if (a.visit_id) return res.status(400).json({ error: 'This coach is on a MOH / POH visit. It leaves the workshop only through the outgoing register.' });
    await db.query("UPDATE coach_shop_assignments SET status = 'Released', released_at = CURRENT_TIMESTAMP WHERE id = ?", [a.id]);
    res.json({ message: 'Coach released from the shop' });
  } catch (error) {
    console.error('Error releasing coach:', error);
    res.status(500).json({ error: 'Failed to release the coach' });
  }
});

module.exports = router;
