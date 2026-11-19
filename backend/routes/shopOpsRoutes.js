/**
 * Per-shop technician register, Daily Work Report (DPR), technician loans and the coach work log.
 *   /api/shop-ops/:slug/...   (that shop's SSE writes; parent shop, PCO, IC/TDH and officials read)
 *   /api/technicians/:id/history
 *   /api/work-log/:coachId     (feeds the Coach Passport)
 * Work is recorded by SELECTING: coach (on a MOH/POH visit) -> work item (manual catalog, filtered to the visit's type) -> technician(s).
 */
const express = require('express');
const bcrypt = require('bcryptjs');
const shopRouter = express.Router({ mergeParams: true });
const globalRouter = express.Router();
const db = require('../config/db');
const { verifyToken, loadShopSlug } = require('../middleware/authMiddleware');
const { shopBySlug } = require('../config/shops');
const { SUB_WORKS } = require('../config/subWorks');
const { notifyShops } = require('../lib/notify');
const { isYmd, ymd, addDays } = require('../lib/helpers');

shopRouter.use(verifyToken); globalRouter.use(verifyToken);

const SSE_ROLES = ['SSE', 'SSE_CW_SHED', 'SSE_CW_WS', 'SSE_PAINT'];
const OFFICIALS = ['ADMIN', 'DME', 'AME', 'IC_TDH', 'MASTER', 'DIRECTOR'];
const TRADES = ['Fitter', 'Carpenter', 'Electrician', 'Painter', 'Welder', 'Blacksmith', 'Tinsmith/Coppersmith', 'Machinist', 'Trimmer', 'Multiskilled technician', 'Helper', 'Cleaner'];
const HOLD = ['Waiting for material', 'Waiting for another shop', 'Manpower short', 'Machine breakdown', 'Awaiting inspection / NDT', 'Awaiting ADME / Director decision', 'Drying time'];
const LINE_STATUS = ['Started', 'In progress', 'Completed', 'Held up'];
const BACKDATE_DAYS = Number(process.env.DPR_BACKDATE_DAYS || 3);
const MAX_HOURS_PER_DAY = 12;
const d10 = (v) => (v ? String(v).slice(0, 10) : null);
const clean = (v, n) => String(v ?? '').trim().slice(0, n);

async function canRead(req, slug) {
  if (OFFICIALS.includes(req.user.role) || ['PCO'].includes(req.user.role)) return true;
  const own = await loadShopSlug(req.user);
  return own === slug || own === 'carriage-wagon'; // the parent shop sees every child shop
}
async function isSse(req, slug) { return SSE_ROLES.includes(req.user.role) && (await loadShopSlug(req.user)) === slug; }
async function guard(req, res, { write = false } = {}) {
  const slug = req.params.slug;
  if (!shopBySlug(slug)) { res.status(404).json({ error: 'Unknown shop' }); return null; }
  if (write ? !(await isSse(req, slug)) : !(await canRead(req, slug))) { res.status(403).json({ error: write ? 'Only the SSE of this shop can do that.' : 'You cannot view this shop.' }); return null; }
  return slug;
}

/** Seeds the manual's work list for a shop once; later edits by the SSE are never overwritten. */
async function ensureCatalog(slug) {
  const items = SUB_WORKS[slug] || [];
  const [have] = await db.query('SELECT code FROM sub_work_catalog WHERE shop_slug = ? AND is_default = 1', [slug]);
  const known = new Set(have.map((r) => r.code));
  let order = 0;
  for (const [name, ref, applies, inferred] of items) {
    order += 1; const code = `${slug.slice(0, 4).toUpperCase()}-${String(order).padStart(3, '0')}`;
    if (!known.has(code)) await db.query('INSERT INTO sub_work_catalog (shop_slug, code, name, manual_ref, applies_to, is_default, inferred, sort_order) VALUES (?, ?, ?, ?, ?, 1, ?, ?)', [slug, code, name, ref, applies, inferred ? 1 : 0, order]);
  }
}

/** Technicians who can work in `slug` on `date`: own staff not on loan elsewhere, plus loaned-in. */
async function techsForShop(slug, date) {
  const [out] = await db.query("SELECT tech_id FROM technician_loans WHERE status = 'Accepted' AND from_date <= ? AND (to_date IS NULL OR to_date >= ?)", [date, date]);
  const away = new Set(out.map((r) => r.tech_id));
  const [home] = await db.query("SELECT * FROM technicians WHERE home_shop_slug = ? AND status = 'Active' ORDER BY name", [slug]);
  const [inn] = await db.query("SELECT t.*, l.from_shop AS loan_from FROM technician_loans l JOIN technicians t ON t.id = l.tech_id WHERE l.to_shop = ? AND l.status = 'Accepted' AND l.from_date <= ? AND (l.to_date IS NULL OR l.to_date >= ?) AND t.status = 'Active'", [slug, date, date]);
  return [...home.filter((t) => !away.has(t.id)).map((t) => ({ ...t, on_loan_from: null })), ...inn.map((t) => ({ ...t, on_loan_from: t.loan_from }))];
}
const techShape = (t) => ({ id: t.id, tech_code: t.tech_code, name: t.name, relation_name: t.relation_name || '', dob: d10(t.dob), joined_on: d10(t.joined_on), trade: t.trade, skill_level: t.skill_level || '', phone: t.phone || '', address: t.address || '', id_proof: t.id_proof || '', home_shop_slug: t.home_shop_slug, status: t.status, on_loan_from: t.on_loan_from || null });

// ---------- catalog
shopRouter.get('/catalog', async (req, res) => {
  try {
    const slug = await guard(req, res); if (!slug) return;
    await ensureCatalog(slug);
    const type = req.query.type;
    let sql = 'SELECT * FROM sub_work_catalog WHERE shop_slug = ?'; const p = [slug];
    if (req.query.all !== '1') sql += ' AND is_active = 1';
    if (['MOH', 'POH'].includes(type)) { sql += " AND applies_to IN ('BOTH', ?)"; p.push(type); }
    const [rows] = await db.query(sql + ' ORDER BY sort_order, id', p);
    res.json(rows.map((r) => ({ id: r.id, code: r.code, name: r.name, manual_ref: r.manual_ref, applies_to: r.applies_to, is_default: !!r.is_default, inferred: !!r.inferred, is_active: !!r.is_active })));
  } catch (e) { console.error('catalog:', e); res.status(500).json({ error: 'Failed to load the work list' }); }
});
shopRouter.post('/catalog', async (req, res) => {
  try {
    const slug = await guard(req, res, { write: true }); if (!slug) return;
    const name = clean(req.body.name, 255); const applies = ['MOH', 'POH', 'BOTH'].includes(req.body.applies_to) ? req.body.applies_to : 'BOTH';
    if (name.length < 3) return res.status(400).json({ error: 'Give the work a name.' });
    const [c] = await db.query("SELECT COUNT(*) AS n FROM sub_work_catalog WHERE shop_slug = ? AND code LIKE 'CUS-%'", [slug]);
    const code = `CUS-${slug.slice(0, 4).toUpperCase()}-${String(Number(c[0].n) + 1).padStart(3, '0')}`;
    const [r] = await db.query("INSERT INTO sub_work_catalog (shop_slug, code, name, manual_ref, applies_to, is_default, sort_order) VALUES (?, ?, ?, 'custom', ?, 0, 999)", [slug, code, name, applies]);
    res.status(201).json({ id: r.insertId, code, name, applies_to: applies, manual_ref: 'custom', is_default: false, is_active: true });
  } catch (e) { res.status(500).json({ error: 'Failed to add the work item' }); }
});
shopRouter.patch('/catalog/:id', async (req, res) => {
  try {
    const slug = await guard(req, res, { write: true }); if (!slug) return;
    const [r] = await db.query('SELECT * FROM sub_work_catalog WHERE id = ? AND shop_slug = ?', [req.params.id, slug]);
    if (!r.length) return res.status(404).json({ error: 'Work item not found' });
    const active = req.body.is_active === undefined ? r[0].is_active : (req.body.is_active ? 1 : 0);
    const name = r[0].is_default ? r[0].name : (clean(req.body.name, 255) || r[0].name); // manual items keep their wording; they can only be switched off
    await db.query('UPDATE sub_work_catalog SET is_active = ?, name = ? WHERE id = ?', [active, name, r[0].id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: 'Failed to update the work item' }); }
});

// ---------- technicians
shopRouter.get('/technicians', async (req, res) => {
  try {
    const slug = await guard(req, res); if (!slug) return;
    const date = isYmd(req.query.date) ? req.query.date : ymd();
    if (req.query.all === '1') { const [rows] = await db.query('SELECT * FROM technicians WHERE home_shop_slug = ? ORDER BY status, name', [slug]); return res.json({ trades: TRADES, technicians: rows.map(techShape) }); }
    res.json({ trades: TRADES, technicians: (await techsForShop(slug, date)).map(techShape) });
  } catch (e) { console.error('technicians:', e); res.status(500).json({ error: 'Failed to load technicians' }); }
});
shopRouter.post('/technicians', async (req, res) => {
  try {
    const slug = await guard(req, res, { write: true }); if (!slug) return;
    const b = req.body || {}; const name = clean(b.name, 100);
    if (name.length < 2) return res.status(400).json({ error: 'Enter the technician\'s full name.' });
    if (!TRADES.includes(b.trade)) return res.status(400).json({ error: 'Choose the trade.' });
    for (const k of ['dob', 'joined_on']) if (b[k] && !isYmd(b[k])) return res.status(400).json({ error: `${k} must be a date (YYYY-MM-DD)` });
    const prefix = (slug === 'paint-shop' || slug === 'painting')
      ? 'TDH-PNT'
      : `TDH-${slug.replace(/[^a-z]/g, '').slice(0, 3).toUpperCase()}`;
    const [c] = await db.query('SELECT COUNT(*) AS n FROM technicians WHERE tech_code LIKE ?', [`${prefix}-%`]);
    let n = Number(c[0].n) + 1, code;
    for (;; n += 1) { code = `${prefix}-${String(n).padStart(4, '0')}`; const [x] = await db.query('SELECT id FROM technicians WHERE tech_code = ?', [code]); if (!x.length) break; } // ids are never reused
    const [r] = await db.query('INSERT INTO technicians (tech_code, name, relation_name, dob, joined_on, trade, skill_level, phone, address, id_proof, home_shop_slug, created_by_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [code, name, clean(b.relation_name, 100) || null, b.dob || null, b.joined_on || null, b.trade, clean(b.skill_level, 30) || null, clean(b.phone, 20) || null, clean(b.address, 255) || null, clean(b.id_proof, 60) || null, slug, req.user.id]);
    const [row] = await db.query('SELECT * FROM technicians WHERE id = ?', [r.insertId]);
    res.status(201).json(techShape(row[0]));
  } catch (e) { console.error('technician create:', e); res.status(500).json({ error: 'Failed to register the technician' }); }
});
shopRouter.patch('/technicians/:id', async (req, res) => {
  try {
    const slug = await guard(req, res, { write: true }); if (!slug) return;
    const [r] = await db.query('SELECT * FROM technicians WHERE id = ? AND home_shop_slug = ?', [req.params.id, slug]);
    if (!r.length) return res.status(404).json({ error: 'Technician not found in your shop' });
    const b = req.body || {}; const t = r[0];
    await db.query('UPDATE technicians SET name = ?, relation_name = ?, trade = ?, skill_level = ?, phone = ?, address = ?, id_proof = ?, status = ? WHERE id = ?',
      [clean(b.name ?? t.name, 100), clean(b.relation_name ?? t.relation_name, 100) || null, TRADES.includes(b.trade) ? b.trade : t.trade, clean(b.skill_level ?? t.skill_level, 30) || null, clean(b.phone ?? t.phone, 20) || null, clean(b.address ?? t.address, 255) || null, clean(b.id_proof ?? t.id_proof, 60) || null, ['Active', 'Inactive'].includes(b.status) ? b.status : t.status, t.id]); // never deleted: history stays
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: 'Failed to save the technician' }); }
});

// ---------- the day
async function dayRow(slug, date, create) {
  let [d] = await db.query('SELECT * FROM dpr_days WHERE shop_slug = ? AND work_date = ?', [slug, date]);
  if (!d.length && create) { await db.query('INSERT INTO dpr_days (shop_slug, work_date) VALUES (?, ?)', [slug, date]); [d] = await db.query('SELECT * FROM dpr_days WHERE shop_slug = ? AND work_date = ?', [slug, date]); }
  return d[0] || null;
}
function checkDate(date) {
  if (!isYmd(date)) return 'Pick the date.';
  if (date > ymd()) return 'The date cannot be in the future.';
  if (date < addDays(ymd(), -BACKDATE_DAYS)) return `Entries can be back-dated by at most ${BACKDATE_DAYS} days. Ask IC/TDH for older dates.`;
  return null;
}
const lineShape = (l) => ({ id: l.id, visit_id: l.visit_id, coach_id: l.coach_id, coach_number: l.coach_number, visit_type: l.visit_type, catalog_id: l.catalog_id, work_name: l.work_name, manual_ref: l.manual_ref, tech_id: l.tech_id, tech_code: l.tech_code, tech_name: l.tech_name, hours: Number(l.hours), status: l.status, hold_reason: l.hold_reason, remark: l.remark, entered_by_name: l.entered_by_name, withdrawn: !!l.withdrawn, paint_stage_id: l.paint_stage_id || null, dft_um: l.dft_um !== null && l.dft_um !== undefined ? Number(l.dft_um) : null, coats: l.coats || null, abrasive_grade: l.abrasive_grade || null, area_m2: l.area_m2 !== null && l.area_m2 !== undefined ? Number(l.area_m2) : null, measured_value: l.measured_value !== null && l.measured_value !== undefined ? Number(l.measured_value) : null, unit: l.unit || null, limit_status: l.limit_status || null });

async function visitsInWorkshop() {
  const [rows] = await db.query(`SELECT v.id, v.visit_no, v.visit_type, v.status, c.id AS coach_id, c.coach_number FROM workshop_visits v JOIN coaches c ON c.id = v.coach_id
     WHERE v.status <> 'COMPLETED' AND EXISTS (SELECT 1 FROM visit_signatures s WHERE s.visit_id = v.id AND s.step_key = 'in_pco') ORDER BY v.id DESC`);
  return rows;
}

shopRouter.get('/dpr', async (req, res) => {
  try {
    const slug = await guard(req, res); if (!slug) return;
    const date = isYmd(req.query.date) ? req.query.date : ymd();
    const day = await dayRow(slug, date, false);
    const techs = await techsForShop(slug, date);
    const [att] = await db.query('SELECT tech_id, status FROM technician_attendance WHERE shop_slug = ? AND work_date = ?', [slug, date]);
    const [lines] = await db.query(`SELECT l.*, c.coach_number, t.tech_code, t.name AS tech_name FROM dpr_lines l JOIN coaches c ON c.id = l.coach_id JOIN technicians t ON t.id = l.tech_id WHERE l.shop_slug = ? AND l.work_date = ? ORDER BY l.id`, [slug, date]);
    res.json({ date, shop_slug: slug, status: day ? day.status : 'Draft', submitted_by: day && day.submitted_by_name, workforce_present: att.filter((a) => a.status === 'Present').length,
      technicians: techs.map(techShape), attendance: Object.fromEntries(att.map((a) => [a.tech_id, a.status])), lines: lines.map(lineShape),
      coaches: await visitsInWorkshop(), hold_reasons: HOLD, line_statuses: LINE_STATUS, backdate_days: BACKDATE_DAYS });
  } catch (e) { console.error('dpr get:', e); res.status(500).json({ error: 'Failed to load the day' }); }
});

shopRouter.put('/dpr/attendance', async (req, res) => {
  try {
    const slug = await guard(req, res, { write: true }); if (!slug) return;
    const { date, entries } = req.body || {};
    const bad = checkDate(date); if (bad) return res.status(400).json({ error: bad });
    const day = await dayRow(slug, date, true);
    if (day.status === 'Submitted') return res.status(409).json({ error: 'This day is submitted. Reopen it to change attendance.' });
    const allowed = new Set((await techsForShop(slug, date)).map((t) => t.id));
    for (const e of entries || []) {
      if (!allowed.has(Number(e.tech_id))) return res.status(400).json({ error: 'A technician in the list does not belong to this shop on that date.' });
      if (!['Present', 'Absent', 'Leave'].includes(e.status)) return res.status(400).json({ error: 'Attendance must be Present, Absent or Leave.' });
      const [ex] = await db.query('SELECT id, shop_slug FROM technician_attendance WHERE tech_id = ? AND work_date = ?', [e.tech_id, date]);
      if (ex.length && ex[0].shop_slug !== slug) return res.status(409).json({ error: 'That technician is already marked in another shop on this date.' });
      if (ex.length) await db.query('UPDATE technician_attendance SET status = ? WHERE id = ?', [e.status, ex[0].id]);
      else await db.query('INSERT INTO technician_attendance (tech_id, shop_slug, work_date, status) VALUES (?, ?, ?, ?)', [e.tech_id, slug, date, e.status]);
    }
    res.json({ ok: true });
  } catch (e) { console.error('attendance:', e); res.status(500).json({ error: 'Failed to save attendance' }); }
});

shopRouter.post('/dpr/lines', async (req, res) => {
  try {
    const slug = await guard(req, res, { write: true }); if (!slug) return;
    const b = req.body || {};
    const bad = checkDate(b.date); if (bad) return res.status(400).json({ error: bad });
    const day = await dayRow(slug, b.date, true);
    if (day.status === 'Submitted') return res.status(409).json({ error: 'This day is submitted. Reopen it to add work.' });
    const [vs] = await db.query(`SELECT v.*, c.coach_number FROM workshop_visits v JOIN coaches c ON c.id = v.coach_id WHERE v.id = ? AND v.status <> 'COMPLETED'
       AND EXISTS (SELECT 1 FROM visit_signatures s WHERE s.visit_id = v.id AND s.step_key = 'in_pco')`, [b.visit_id]);
    if (!vs.length) return res.status(400).json({ error: 'Choose a coach that is in the workshop on a MOH / POH visit.' });
    const v = vs[0];
    await ensureCatalog(slug);
    const ids = Array.isArray(b.catalog_ids) ? b.catalog_ids : [b.catalog_id];
    const items = [];
    for (const id of ids) {
      const [c] = await db.query('SELECT * FROM sub_work_catalog WHERE id = ? AND shop_slug = ? AND is_active = 1', [id, slug]);
      if (!c.length) return res.status(400).json({ error: 'A selected work item is not on this shop\'s list.' });
      if (c[0].applies_to !== 'BOTH' && c[0].applies_to !== v.visit_type) return res.status(400).json({ error: `"${c[0].name}" is a ${c[0].applies_to}-only work. Coach ${v.coach_number} is registered for ${v.visit_type}.` });
      items.push(c[0]);
    }
    const [cRows] = await db.query('SELECT * FROM coaches WHERE id = ?', [v.coach_id]);
    const coach = cRows[0] || {};
    const isHeritage = coach.built_year < 2000 || coach.is_heritage === 1 || coach.heritage_listed === 1;

    for (const it of items) {
      const isMod = b.is_modification || /replace|renew|modifi|conversion|alteration/i.test(it.name);
      if (isHeritage && isMod && !coach.unesco_permission_ref && !b.unesco_permission_ref) {
        return res.status(403).json({ error: `Heritage stock built before 2000 (Coach ${coach.coach_number}) is UNESCO Heritage protected. Modification or basic design/material change requires written UNESCO permission reference (§0.6 / Introduction).` });
      }
    }

    const techIds = (Array.isArray(b.tech_ids) ? b.tech_ids : []).map(Number);
    if (!items.length || !techIds.length) return res.status(400).json({ error: 'Select the work and at least one technician.' });
    const hours = Number(b.hours); if (!(hours > 0 && hours <= MAX_HOURS_PER_DAY)) return res.status(400).json({ error: `Hours must be between 0.5 and ${MAX_HOURS_PER_DAY}.` });
    const status = LINE_STATUS.includes(b.status) ? b.status : 'In progress';
    if (status === 'Held up' && !HOLD.includes(b.hold_reason)) return res.status(400).json({ error: 'Choose why the work is held up.' });
    const allowed = new Map((await techsForShop(slug, b.date)).map((t) => [t.id, t]));
    for (const tid of techIds) {
      if (!allowed.has(tid)) return res.status(400).json({ error: 'A selected technician is not available to this shop on that date.' });
      const [a] = await db.query('SELECT status FROM technician_attendance WHERE tech_id = ? AND work_date = ? AND shop_slug = ?', [tid, b.date, slug]);
      if (!a.length || a[0].status !== 'Present') return res.status(400).json({ error: `${allowed.get(tid).name} (${allowed.get(tid).tech_code}) is not marked Present on ${b.date}.` });
      const [sum] = await db.query('SELECT COALESCE(SUM(hours), 0) AS h FROM dpr_lines WHERE tech_id = ? AND work_date = ? AND withdrawn = 0', [tid, b.date]);
      if (Number(sum[0].h) + hours * items.length > MAX_HOURS_PER_DAY) return res.status(400).json({ error: `${allowed.get(tid).name} would exceed ${MAX_HOURS_PER_DAY} hours on ${b.date}.` });
    }
    const created = [];
    for (const it of items) for (const tid of techIds) {
      const [r] = await db.query(`INSERT INTO dpr_lines (day_id, shop_slug, work_date, visit_id, coach_id, visit_type, catalog_id, work_name, manual_ref, tech_id, hours, status, hold_reason, remark, entered_by_id, entered_by_name, entered_by_emp, paint_stage_id, dft_um, coats, abrasive_grade, area_m2, measured_value, unit, limit_status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [day.id, slug, b.date, v.id, v.coach_id, v.visit_type, it.id, it.name, it.manual_ref, tid, hours, status, status === 'Held up' ? b.hold_reason : null, clean(b.remark, 255) || null, req.user.id, req.user.name, req.user.employee_id || null, b.paint_stage_id || null, b.dft_um || null, b.coats || null, b.abrasive_grade || null, b.area_m2 || null, b.measured_value || null, b.unit || null, b.limit_status || null]);
      created.push(r.insertId);
    }
    res.status(201).json({ created: created.length });
  } catch (e) { console.error('dpr line:', e); res.status(500).json({ error: 'Failed to record the work' }); }
});

shopRouter.delete('/dpr/lines/:id', async (req, res) => {
  try {
    const slug = await guard(req, res, { write: true }); if (!slug) return;
    const [l] = await db.query('SELECT l.*, d.status AS day_status FROM dpr_lines l JOIN dpr_days d ON d.id = l.day_id WHERE l.id = ? AND l.shop_slug = ?', [req.params.id, slug]);
    if (!l.length) return res.status(404).json({ error: 'Line not found' });
    if (l[0].day_status === 'Submitted') return res.status(409).json({ error: 'The day is submitted. Reopen it first.' });
    await db.query('UPDATE dpr_lines SET withdrawn = 1 WHERE id = ?', [l[0].id]); // kept for the audit trail, shown as withdrawn
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: 'Failed to withdraw the line' }); }
});

shopRouter.post('/dpr/submit', async (req, res) => {
  try {
    const slug = await guard(req, res, { write: true }); if (!slug) return;
    const { date, password } = req.body || {};
    const bad = checkDate(date); if (bad) return res.status(400).json({ error: bad });
    const [emp] = await db.query('SELECT password, name, employee_id FROM employees WHERE id = ?', [req.user.id]);
    if (!password || !(await bcrypt.compare(String(password), emp[0].password))) return res.status(401).json({ error: 'Password is wrong. The day was not submitted.' });
    const day = await dayRow(slug, date, true);
    if (day.status === 'Submitted') return res.status(409).json({ error: 'Already submitted.' });
    const [att] = await db.query("SELECT COUNT(*) AS n FROM technician_attendance WHERE shop_slug = ? AND work_date = ? AND status = 'Present'", [slug, date]);
    const [cnt] = await db.query('SELECT COUNT(*) AS n FROM dpr_lines WHERE day_id = ? AND withdrawn = 0', [day.id]);
    if (!Number(att[0].n) && !Number(cnt[0].n)) return res.status(400).json({ error: 'Mark attendance or record work before submitting.' });
    await db.query("UPDATE dpr_days SET status = 'Submitted', workforce_present = ?, submitted_by_id = ?, submitted_by_name = ?, submitted_by_emp = ?, submitted_at = CURRENT_TIMESTAMP WHERE id = ?", [Number(att[0].n), req.user.id, emp[0].name, emp[0].employee_id, day.id]);
    await notifyShops(db, ['carriage-wagon', 'pco'], { type: 'dpr', title: `${shopBySlug(slug).name}: daily work report submitted for ${date}`, body: `${att[0].n} present, ${cnt[0].n} work line(s)`, metadata: { shop: slug, date } }, slug, req.user.id);
    res.json({ status: 'Submitted', workforce_present: Number(att[0].n), lines: Number(cnt[0].n) });
  } catch (e) { console.error('dpr submit:', e); res.status(500).json({ error: 'Failed to submit the day' }); }
});
shopRouter.post('/dpr/reopen', async (req, res) => {
  try {
    const slug = await guard(req, res, { write: true }); if (!slug) return;
    const reason = clean(req.body.reason, 200); if (reason.length < 5) return res.status(400).json({ error: 'Give the reason for reopening.' });
    const day = await dayRow(slug, req.body.date, false); if (!day) return res.status(404).json({ error: 'No report for that date.' });
    await db.query("UPDATE dpr_days SET status = 'Draft', reopen_note = ? WHERE id = ?", [`${reason} (${req.user.name}, ${ymd()})`, day.id]);
    res.json({ status: 'Draft' });
  } catch (e) { res.status(500).json({ error: 'Failed to reopen' }); }
});

shopRouter.get('/stats', async (req, res) => {
  try {
    const slug = await guard(req, res); if (!slug) return;
    const from = isYmd(req.query.from) ? req.query.from : addDays(ymd(), -29); const to = isYmd(req.query.to) ? req.query.to : ymd();
    const base = 'FROM dpr_lines l JOIN dpr_days d ON d.id = l.day_id WHERE l.shop_slug = ? AND l.work_date BETWEEN ? AND ? AND l.withdrawn = 0';
    const [byTech] = await db.query(`SELECT t.tech_code, t.name, SUM(l.hours) AS hours, COUNT(*) AS lines FROM dpr_lines l JOIN technicians t ON t.id = l.tech_id JOIN dpr_days d ON d.id = l.day_id WHERE l.shop_slug = ? AND l.work_date BETWEEN ? AND ? AND l.withdrawn = 0 GROUP BY t.id, t.tech_code, t.name ORDER BY hours DESC`, [slug, from, to]);
    const [byWork] = await db.query(`SELECT l.work_name, COUNT(*) AS lines, SUM(l.hours) AS hours ${base} GROUP BY l.work_name ORDER BY hours DESC LIMIT 15`, [slug, from, to]);
    const [byCoach] = await db.query(`SELECT c.coach_number, l.visit_type, SUM(l.hours) AS hours, COUNT(*) AS lines FROM dpr_lines l JOIN coaches c ON c.id = l.coach_id JOIN dpr_days d ON d.id = l.day_id WHERE l.shop_slug = ? AND l.work_date BETWEEN ? AND ? AND l.withdrawn = 0 GROUP BY c.id, c.coach_number, l.visit_type ORDER BY hours DESC`, [slug, from, to]);
    const [held] = await db.query(`SELECT l.hold_reason, COUNT(*) AS lines ${base} AND l.status = 'Held up' GROUP BY l.hold_reason ORDER BY lines DESC`, [slug, from, to]);
    const [days] = await db.query("SELECT COUNT(*) AS n, COALESCE(SUM(workforce_present), 0) AS p FROM dpr_days WHERE shop_slug = ? AND status = 'Submitted' AND work_date BETWEEN ? AND ?", [slug, from, to]);
    const num = (rows) => rows.map((r) => ({ ...r, hours: Number(r.hours), lines: Number(r.lines) }));
    res.json({ from, to, days_submitted: Number(days[0].n), avg_present: Number(days[0].n) ? Math.round((Number(days[0].p) / Number(days[0].n)) * 10) / 10 : 0, by_technician: num(byTech), by_work: num(byWork), by_coach: num(byCoach), held_up: num(held) });
  } catch (e) { console.error('stats:', e); res.status(500).json({ error: 'Failed to build statistics' }); }
});

// ---------- loans (the dropbox)
const loanShape = (l) => ({ id: l.id, tech_id: l.tech_id, tech_code: l.tech_code, tech_name: l.tech_name, trade: l.trade, from_shop: l.from_shop, to_shop: l.to_shop, from_date: d10(l.from_date), to_date: d10(l.to_date), status: l.status, reason: l.reason, requested_by: l.requested_by, decided_by: l.decided_by, decision_note: l.decision_note });
shopRouter.get('/loans', async (req, res) => {
  try {
    const slug = await guard(req, res); if (!slug) return;
    const [rows] = await db.query('SELECT l.*, t.tech_code, t.name AS tech_name, t.trade FROM technician_loans l JOIN technicians t ON t.id = l.tech_id WHERE l.from_shop = ? OR l.to_shop = ? ORDER BY l.id DESC LIMIT 100', [slug, slug]);
    res.json({ inbox: rows.filter((l) => l.to_shop === slug).map(loanShape), outbox: rows.filter((l) => l.from_shop === slug).map(loanShape) });
  } catch (e) { res.status(500).json({ error: 'Failed to load loans' }); }
});
shopRouter.post('/loans', async (req, res) => {
  try {
    const slug = await guard(req, res, { write: true }); if (!slug) return;
    const b = req.body || {};
    if (!shopBySlug(b.to_shop) || b.to_shop === slug || ['pco', 'rpf', 'administration', 'cw-tdh-shed'].includes(b.to_shop)) return res.status(400).json({ error: 'Choose the workshop to send the technician to.' });
    if (!isYmd(b.from_date) || (b.to_date && (!isYmd(b.to_date) || b.to_date < b.from_date))) return res.status(400).json({ error: 'Give valid from / to dates.' });
    const [t] = await db.query("SELECT * FROM technicians WHERE id = ? AND home_shop_slug = ? AND status = 'Active'", [b.tech_id, slug]);
    if (!t.length) return res.status(404).json({ error: 'Technician not found in your shop.' });
    const [clash] = await db.query("SELECT id FROM technician_loans WHERE tech_id = ? AND status IN ('Pending', 'Accepted') AND (to_date IS NULL OR to_date >= ?) AND from_date <= ?", [t[0].id, b.from_date, b.to_date || '9999-12-31']);
    if (clash.length) return res.status(409).json({ error: 'This technician already has a loan for those dates.' });
    const [r] = await db.query('INSERT INTO technician_loans (tech_id, from_shop, to_shop, from_date, to_date, reason, requested_by) VALUES (?, ?, ?, ?, ?, ?, ?)', [t[0].id, slug, b.to_shop, b.from_date, b.to_date || null, clean(b.reason, 255) || null, req.user.name]);
    await notifyShops(db, [b.to_shop], { type: 'loan', title: `${shopBySlug(slug).name} wants to send ${t[0].name} (${t[0].tech_code}) to your shop`, body: `${b.from_date}${b.to_date ? ` to ${b.to_date}` : ' onwards'} - open the Technicians dropbox to accept or decline`, metadata: { loanId: r.insertId } }, slug, req.user.id);
    res.status(201).json({ id: r.insertId, status: 'Pending' });
  } catch (e) { console.error('loan:', e); res.status(500).json({ error: 'Failed to send the request' }); }
});
shopRouter.post('/loans/:id/decision', async (req, res) => {
  try {
    const slug = await guard(req, res, { write: true }); if (!slug) return;
    const [l] = await db.query("SELECT * FROM technician_loans WHERE id = ? AND to_shop = ? AND status = 'Pending'", [req.params.id, slug]);
    if (!l.length) return res.status(404).json({ error: 'No pending request for your shop.' });
    const accept = !!req.body.accept; const note = clean(req.body.reason, 255);
    if (!accept && note.length < 3) return res.status(400).json({ error: 'Give a reason for declining.' });
    await db.query('UPDATE technician_loans SET status = ?, decided_by = ?, decision_note = ? WHERE id = ?', [accept ? 'Accepted' : 'Declined', req.user.name, note || null, l[0].id]);
    await notifyShops(db, [l[0].from_shop], { type: 'loan', title: `${shopBySlug(slug).name} ${accept ? 'accepted' : 'declined'} your technician request`, body: note, metadata: { loanId: l[0].id } }, slug, req.user.id);
    res.json({ status: accept ? 'Accepted' : 'Declined' });
  } catch (e) { res.status(500).json({ error: 'Failed to record the decision' }); }
});
shopRouter.post('/loans/:id/end', async (req, res) => { // home SSE recalls, destination SSE returns early
  try {
    const slug = await guard(req, res, { write: true }); if (!slug) return;
    const [l] = await db.query("SELECT * FROM technician_loans WHERE id = ? AND (from_shop = ? OR to_shop = ?) AND status IN ('Pending', 'Accepted')", [req.params.id, slug, slug]);
    if (!l.length) return res.status(404).json({ error: 'No active loan found.' });
    const status = l[0].from_shop === slug ? 'Recalled' : 'Ended';
    await db.query('UPDATE technician_loans SET status = ?, to_date = ?, decided_by = ? WHERE id = ?', [status, l[0].status === 'Pending' || l[0].from_date > ymd() ? l[0].from_date : ymd(), req.user.name, l[0].id]);
    await notifyShops(db, [l[0].from_shop === slug ? l[0].to_shop : l[0].from_shop], { type: 'loan', title: `Technician loan ${status.toLowerCase()} by ${shopBySlug(slug).name}`, body: '', metadata: { loanId: l[0].id } }, slug, req.user.id);
    res.json({ status });
  } catch (e) { res.status(500).json({ error: 'Failed to end the loan' }); }
});

// ---------- technician history and the coach work log
globalRouter.get('/technicians/:id/history', async (req, res) => {
  try {
    const [t] = await db.query('SELECT * FROM technicians WHERE id = ?', [req.params.id]);
    if (!t.length) return res.status(404).json({ error: 'Technician not found' });
    const own = await loadShopSlug(req.user);
    const [loanShops] = await db.query('SELECT from_shop, to_shop FROM technician_loans WHERE tech_id = ?', [t[0].id]);
    const involved = new Set([t[0].home_shop_slug, ...loanShops.flatMap((l) => [l.from_shop, l.to_shop])]);
    if (!(OFFICIALS.includes(req.user.role) || req.user.role === 'PCO' || own === 'carriage-wagon' || involved.has(own))) return res.status(403).json({ error: 'You cannot view this technician.' });
    const [lines] = await db.query(`SELECT l.*, c.coach_number FROM dpr_lines l JOIN coaches c ON c.id = l.coach_id WHERE l.tech_id = ? ORDER BY l.work_date DESC, l.id DESC LIMIT 500`, [t[0].id]);
    const [loans] = await db.query('SELECT l.*, ? AS tech_code, ? AS tech_name, ? AS trade FROM technician_loans l WHERE l.tech_id = ? ORDER BY l.id DESC', [t[0].tech_code, t[0].name, t[0].trade, t[0].id]);
    const [att] = await db.query("SELECT COUNT(*) AS n FROM technician_attendance WHERE tech_id = ? AND status = 'Present'", [t[0].id]);
    const active = lines.filter((l) => !l.withdrawn);
    res.json({ technician: techShape(t[0]), days_present: Number(att[0].n), total_hours: active.reduce((s, l) => s + Number(l.hours), 0),
      timeline: lines.map((l) => ({ date: d10(l.work_date), shop: (shopBySlug(l.shop_slug) || {}).name || l.shop_slug, coach: l.coach_number, visit_type: l.visit_type, work: l.work_name, hours: Number(l.hours), status: l.status, withdrawn: !!l.withdrawn, entered_by: l.entered_by_name })), loans: loans.map(loanShape) });
  } catch (e) { console.error('history:', e); res.status(500).json({ error: 'Failed to load the history' }); }
});

globalRouter.get('/work-log/:coachId', async (req, res) => {
  try {
    const [visits] = await db.query('SELECT id, visit_no, visit_type, status, arrival_date FROM workshop_visits WHERE coach_id = ? ORDER BY id DESC', [req.params.coachId]);
    const out = [];
    for (const v of visits) {
      const [lines] = await db.query(`SELECT l.*, t.tech_code, t.name AS tech_name, d.submitted_by_name, d.status AS day_status FROM dpr_lines l JOIN technicians t ON t.id = l.tech_id JOIN dpr_days d ON d.id = l.day_id WHERE l.visit_id = ? ORDER BY l.shop_slug, l.work_date, l.id`, [v.id]);
      const shops = {};
      for (const l of lines) {
        const s = (shops[l.shop_slug] ||= { shop_slug: l.shop_slug, shop_name: (shopBySlug(l.shop_slug) || {}).name || l.shop_slug, hours: 0, days: {} });
        const day = (s.days[d10(l.work_date)] ||= { date: d10(l.work_date), submitted: l.day_status === 'Submitted', sse: l.submitted_by_name || l.entered_by_name, entries: [] });
        day.entries.push({ work: l.work_name, manual_ref: l.manual_ref, tech_code: l.tech_code, tech_name: l.tech_name, hours: Number(l.hours), status: l.status, hold_reason: l.hold_reason, withdrawn: !!l.withdrawn, entered_by: l.entered_by_name });
        if (!l.withdrawn) s.hours += Number(l.hours);
      }
      out.push({ visit_id: v.id, visit_no: v.visit_no, visit_type: v.visit_type, status: v.status, arrival_date: d10(v.arrival_date), shops: Object.values(shops).map((s) => ({ ...s, days: Object.values(s.days) })) });
    }
    res.json({ visits: out });
  } catch (e) { console.error('work-log:', e); res.status(500).json({ error: 'Failed to load the work log' }); }
});

// ---------- all workshop workers and real-time assignment data
globalRouter.get('/workers', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM technicians ORDER BY home_shop_slug, tech_code');
    const out = [];
    const todayDate = ymd();
    for (const t of rows) {
      // Find latest work line
      const [lines] = await db.query(
        `SELECT l.work_name, c.coach_number, l.shop_slug, l.work_date, l.status
         FROM dpr_lines l
         LEFT JOIN coaches c ON c.id = l.coach_id
         WHERE l.tech_id = ? AND l.withdrawn = 0
         ORDER BY l.work_date DESC, l.id DESC LIMIT 1`,
        [t.id]
      );
      // Find days present
      const [att] = await db.query("SELECT COUNT(*) AS n FROM technician_attendance WHERE tech_id = ? AND status = 'Present'", [t.id]);
      // Find total hours
      const [hrs] = await db.query("SELECT COALESCE(SUM(hours), 0) AS total FROM dpr_lines WHERE tech_id = ? AND withdrawn = 0", [t.id]);
      // Find current loan
      const [loan] = await db.query(
        "SELECT to_shop FROM technician_loans WHERE tech_id = ? AND status = 'Accepted' AND from_date <= ? AND (to_date IS NULL OR to_date >= ?) LIMIT 1",
        [t.id, todayDate, todayDate]
      );

      out.push({
        ...techShape(t),
        days_present: Number(att[0]?.n || 0),
        total_hours: Number(hrs[0]?.total || 0),
        on_loan_to: loan[0]?.to_shop || null,
        latest_work: lines[0] ? {
          work_name: lines[0].work_name,
          coach_number: lines[0].coach_number || 'General',
          shop_slug: lines[0].shop_slug,
          work_date: d10(lines[0].work_date),
          status: lines[0].status
        } : null
      });
    }
    res.json({ workers: out });
  } catch (e) {
    console.error('workers error:', e);
    res.status(500).json({ error: 'Failed to load workers' });
  }
});

// ---------- real-time manpower utilization statistics across shops
globalRouter.get('/manpower/utilization', async (req, res) => {
  try {
    const todayDate = ymd();
    const [totalTechs] = await db.query("SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'Active' THEN 1 ELSE 0 END) AS active FROM technicians");
    const [loans] = await db.query("SELECT COUNT(*) AS count FROM technician_loans WHERE status = 'Accepted' AND from_date <= ? AND (to_date IS NULL OR to_date >= ?)", [todayDate, todayDate]);

    // Hours and worker count by shop from dpr_lines
    const [shopHours] = await db.query(`
      SELECT shop_slug, SUM(hours) as hours, COUNT(DISTINCT tech_id) as workers_count, COUNT(*) as lines_count
      FROM dpr_lines
      WHERE withdrawn = 0
      GROUP BY shop_slug
      ORDER BY hours DESC
    `);

    // Hours and worker count by trade
    const [tradeHours] = await db.query(`
      SELECT t.trade, SUM(l.hours) as hours, COUNT(DISTINCT l.tech_id) as workers_count
      FROM dpr_lines l
      JOIN technicians t ON t.id = l.tech_id
      WHERE l.withdrawn = 0
      GROUP BY t.trade
      ORDER BY hours DESC
    `);

    // Total manpower hours booked across all shops
    const totalHours = shopHours.reduce((sum, s) => sum + Number(s.hours || 0), 0);

    // Recent attendance history
    const [attStats] = await db.query(`
      SELECT work_date, SUM(workforce_present) as present, COUNT(*) as submitted_shops
      FROM dpr_days
      WHERE status = 'Submitted'
      GROUP BY work_date
      ORDER BY work_date DESC
      LIMIT 14
    `);

    // Home shop count distribution of active staff
    const [shopStaff] = await db.query(`
      SELECT home_shop_slug, COUNT(*) as count
      FROM technicians
      WHERE status = 'Active'
      GROUP BY home_shop_slug
    `);

    res.json({
      total_workers: Number(totalTechs[0]?.total || 0),
      active_workers: Number(totalTechs[0]?.active || 0),
      on_loan_workers: Number(loans[0]?.count || 0),
      total_hours: totalHours,
      by_shop: shopHours.map((s) => ({
        shop_slug: s.shop_slug,
        shop_name: (shopBySlug(s.shop_slug) || {}).name || s.shop_slug,
        hours: Number(s.hours || 0),
        workers_count: Number(s.workers_count || 0),
        lines_count: Number(s.lines_count || 0)
      })),
      by_trade: tradeHours.map((t) => ({
        trade: t.trade,
        hours: Number(t.hours || 0),
        workers_count: Number(t.workers_count || 0)
      })),
      staff_by_shop: shopStaff.map((s) => ({
        shop_slug: s.home_shop_slug,
        shop_name: (shopBySlug(s.home_shop_slug) || {}).name || s.home_shop_slug,
        count: Number(s.count || 0)
      })),
      attendance_history: attStats.map((a) => ({
        date: d10(a.work_date),
        present: Number(a.present || 0),
        submitted_shops: Number(a.submitted_shops || 0)
      }))
    });
  } catch (e) {
    console.error('manpower utilization error:', e);
    res.status(500).json({ error: 'Failed to build manpower utilization' });
  }
});

module.exports = { shopRouter, globalRouter };
