const express = require('express');
const bcrypt = require('bcryptjs');
const router = express.Router();
const db = require('../config/db');
const { verifyToken } = require('../middleware/authMiddleware');
const { VISIT_CREATORS } = require('../config/permissions');
const { SCHEDULES } = require('../config/schedules');
const { FLOW, nextStep, byKey, COMPLETED } = require('../config/visitFlow');
const { shopBySlug, WORKSHOP_CW } = require('../config/shops');
const { freshSteps } = require('../config/workflow');
const { collectDefects, raiseDefect } = require('../lib/defects');
const { notifyShops } = require('../lib/notify');
const { incomingTemplate, matchesTemplate } = require('../config/sheetTemplates');
const { signatureHash, payloadHash, GENESIS } = require('../lib/signature');
const { loadCalendars, addWorkingDays, workingDaysBetween } = require('../lib/workingDays');
const { ymd, isYmd, parseJson } = require('../lib/helpers');

router.use(verifyToken);

const STATES = ['ok', 'defect', 'na'];

async function loadVisit(id) {
  const [rows] = await db.query(
    'SELECT v.*, c.coach_number, c.coach_type, c.is_heritage FROM workshop_visits v JOIN coaches c ON v.coach_id = c.id WHERE v.id = ?', [id]);
  return rows[0] || null;
}
const loadSignatures = async (visitId) => (await db.query('SELECT * FROM visit_signatures WHERE visit_id = ? ORDER BY id ASC', [visitId]))[0];

/** The document each signature covers: the saved sheet for the sheet steps, otherwise the visit identity. */
function payloadFor(visit, stepKey) {
  if (stepKey === 'in_sheet') return { visit_no: visit.visit_no, coach: visit.coach_number, step: stepKey, sheet: parseJson(visit.incoming_sheet, null) };
  if (stepKey === 'out_sheet') return { visit_no: visit.visit_no, coach: visit.coach_number, step: stepKey, sheet: parseJson(visit.outgoing_sheet, null) };
  return { visit_no: visit.visit_no, coach: visit.coach_number, step: stepKey };
}

/** Re-computes the whole signature chain and the sheet hashes; any edit after signing shows up here. */
function verifyChain(visit, sigs) {
  let prev = GENESIS;
  for (const s of sigs) {
    if (s.prev_hash !== prev) return { valid: false, broken_at: s.step_key, reason: 'Signature chain order was altered' };
    if (payloadHash(payloadFor(visit, s.step_key)) !== s.payload_hash) return { valid: false, broken_at: s.step_key, reason: 'The signed document was changed after signing' };
    const expected = signatureHash({ prevHash: prev, visitNo: visit.visit_no, stepKey: s.step_key, role: s.role, employeeId: s.signer_employee_id, signedAt: s.signed_at, payloadHash: s.payload_hash });
    if (expected !== s.signature_hash) return { valid: false, broken_at: s.step_key, reason: 'Signature hash does not match' };
    prev = s.signature_hash;
  }
  return { valid: true, signatures: sigs.length };
}

async function openDefectCount(coachId) {
  const [rows] = await db.query("SELECT COUNT(*) AS n FROM coach_defects WHERE coach_id = ? AND status <> 'Rectified'", [coachId]);
  return Number(rows[0].n);
}

async function describe(visit, user) {
  const sigs = await loadSignatures(visit.id);
  const signed = new Set(sigs.map((s) => s.step_key));
  const next = nextStep([...signed]);
  const calendars = await loadCalendars();
  const open = await openDefectCount(visit.coach_id);
  const steps = FLOW.map((s) => {
    const sig = sigs.find((x) => x.step_key === s.key);
    return {
      key: s.key, phase: s.phase, role: s.role, label: s.label, by: s.by, sheet: s.sheet || null,
      signed: !!sig, signature: sig ? { signer_name: sig.signer_name, signer_employee_id: sig.signer_employee_id, signed_at: sig.signed_at, remarks: sig.remarks, hash: sig.signature_hash } : null,
      is_next: !!next && next.key === s.key,
      can_sign: !!next && next.key === s.key && !!user && user.role === s.role,
    };
  });
  return {
    id: visit.id, visit_no: visit.visit_no, visit_type: visit.visit_type, status: visit.status,
    coach_id: visit.coach_id, coach_number: visit.coach_number, coach_type: visit.coach_type, is_heritage: !!visit.is_heritage,
    arrival_date: visit.arrival_date, accepted_on: visit.accepted_on, target_date: visit.target_date, allowance_days: visit.allowance_days,
    completed_on: visit.completed_on, opened_by_name: visit.opened_by_name, remarks: visit.remarks,
    working_days_used: visit.accepted_on ? workingDaysBetween(visit.accepted_on, visit.completed_on || ymd(), calendars) : 0,
    next_step: next ? { key: next.key, role: next.role, label: next.label, by: next.by } : null,
    steps, open_defects: open,
    type_locked: signed.has('in_pco'), // PCO confirmed the overhaul type: it now governs every shop
    sheet_template: { incoming: incomingTemplate(visit.visit_type) },
    incoming_sheet: parseJson(visit.incoming_sheet, null), outgoing_sheet: parseJson(visit.outgoing_sheet, null),
    verification: verifyChain(visit, sigs),
  };
}

// GET /api/visits?active=1&coach_id=
router.get('/', async (req, res) => {
  try {
    let sql = 'SELECT v.id FROM workshop_visits v WHERE 1 = 1';
    const params = [];
    if (req.query.active) sql += " AND v.status <> 'COMPLETED'";
    if (req.query.coach_id) { sql += ' AND v.coach_id = ?'; params.push(req.query.coach_id); }
    sql += ' ORDER BY v.id DESC LIMIT 100';
    const [ids] = await db.query(sql, params);
    const out = [];
    for (const { id } of ids) out.push(await describe(await loadVisit(id), req.user));
    res.json(out);
  } catch (error) {
    console.error('Error listing visits:', error);
    res.status(500).json({ error: 'Failed to list MOH / POH visits' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const v = await loadVisit(req.params.id);
    if (!v) return res.status(404).json({ error: 'Visit not found' });
    res.json(await describe(v, req.user));
  } catch (error) {
    console.error('Error fetching visit:', error);
    res.status(500).json({ error: 'Failed to fetch the visit' });
  }
});

// POST /api/visits - a coach arrives for MOH / POH
router.post('/', async (req, res) => {
  try {
    if (!VISIT_CREATORS.includes(req.user.role)) return res.status(403).json({ error: 'Only the workshop C&W SSE, IC/TDH, PCO or RPF can register an arriving coach.' });
    const { coach_id, visit_type, arrival_date, remarks } = req.body;
    if (!['MOH', 'POH'].includes(visit_type)) return res.status(400).json({ error: 'visit_type must be MOH or POH' });
    const [coach] = await db.query('SELECT id, coach_number, status FROM coaches WHERE id = ?', [coach_id]);
    if (!coach.length) return res.status(404).json({ error: 'Coach not found' });
    if (String(coach[0].status).startsWith('STATIC')) return res.status(400).json({ error: 'A static (restaurant) coach does not come for MOH / POH.' });
    const [active] = await db.query("SELECT visit_no FROM workshop_visits WHERE coach_id = ? AND status <> 'COMPLETED'", [coach_id]);
    if (active.length) return res.status(409).json({ error: `Coach ${coach[0].coach_number} already has an open visit (${active[0].visit_no}).` });
    const year = new Date().getFullYear();
    // The number does not carry the overhaul type, so the type can still be corrected before PCO confirms it.
    const [cnt] = await db.query('SELECT COUNT(*) AS n FROM workshop_visits WHERE visit_no LIKE ? OR visit_no LIKE ?', [`VIS-${year}-%`, `VIS-%-${year}-%`]);
    const visitNo = `VIS-${year}-${String(Number(cnt[0].n) + 1).padStart(4, '0')}`;
    const [r] = await db.query(
      `INSERT INTO workshop_visits (visit_no, coach_id, visit_type, status, arrival_date, allowance_days, opened_by_id, opened_by_name, remarks)
       VALUES (?, ?, ?, 'AWAITING_GATE_IN', ?, ?, ?, ?, ?)`,
      [visitNo, coach_id, visit_type, isYmd(arrival_date) ? arrival_date : ymd(), SCHEDULES[visit_type].workingDays, req.user.id, req.user.name, remarks || null]);
    res.status(201).json(await describe(await loadVisit(r.insertId), req.user));
  } catch (error) {
    console.error('Error creating visit:', error);
    res.status(500).json({ error: 'Failed to register the arriving coach' });
  }
});

// PUT /api/visits/:id/sheet/:phase - save the s3011 incoming or s3012 outgoing check sheet (workshop C&W SSE)
router.put('/:id/sheet/:phase', async (req, res) => {
  const phase = req.params.phase;
  if (!['incoming', 'outgoing'].includes(phase)) return res.status(400).json({ error: 'phase must be incoming or outgoing' });
  if (req.user.role !== 'SSE_CW_WS') return res.status(403).json({ error: 'The check sheet is filled by the SSE of the Carriage & Wagon Shop/TDH (workshop).' });
  const conn = await db.getConnection();
  try {
    const v = await loadVisit(req.params.id);
    if (!v) { conn.release(); return res.status(404).json({ error: 'Visit not found' }); }
    const sigs = await loadSignatures(v.id);
    const signed = new Set(sigs.map((s) => s.step_key));
    const sheetStep = phase === 'incoming' ? 'in_sheet' : 'out_sheet';
    if (signed.has(sheetStep)) { conn.release(); return res.status(409).json({ error: 'This sheet is already signed and cannot be changed.' }); }
    const next = nextStep([...signed]);
    if (!next || next.key !== sheetStep) {
      conn.release();
      return res.status(409).json({ error: phase === 'incoming' ? 'The gate (RPF) and PCO entries must be signed before the incoming check sheet.' : 'The coach must be accepted into the workshop first.' });
    }
    const { sections, remarks = '' } = req.body;
    if (phase === 'incoming' && !matchesTemplate(sections, v.visit_type)) {
      conn.release();
      return res.status(400).json({ error: `This coach is registered for ${v.visit_type}. The incoming check sheet must be the ${v.visit_type} checklist, exactly as issued - reload the page to get it.` });
    }
    if (!Array.isArray(sections) || !sections.length) { conn.release(); return res.status(400).json({ error: 'The check sheet has no items.' }); }
    for (const sec of sections) {
      if (!Array.isArray(sec.items) || sec.items.some((it) => !STATES.includes(it.state))) { conn.release(); return res.status(400).json({ error: `Answer every item in "${sec.title}".` }); }
    }
    const stored = [];
    await conn.beginTransaction();
    if (phase === 'outgoing') {
      if (sections.some((sec) => sec.items.some((it) => it.state === 'defect'))) { await conn.rollback(); conn.release(); return res.status(400).json({ error: 'The outgoing sheet needs zero defects. Rectify the work (the shop closes the memo) and mark the item OK.' }); }
      if (await openDefectCount(v.coach_id)) { await conn.rollback(); conn.release(); return res.status(409).json({ error: 'Open defects remain on this coach. The shops must complete their memos first.' }); }
      sections.forEach((sec) => stored.push({ title: sec.title, items: sec.items.map((it) => ({ text: it.text, state: it.state, remark: it.remark || '' })) }));
    } else {
      const { items: defectItems, errors } = collectDefects(sections);
      if (errors.length) { await conn.rollback(); conn.release(); return res.status(400).json({ error: errors[0], errors }); }
      // Items already raised on an earlier save keep their defect id; only new defects raise new memos.
      const [existing] = await conn.query('SELECT id FROM coach_defects WHERE visit_id = ?', [v.id]);
      const have = new Set(existing.map((e) => e.id));
      const shop = shopBySlug(WORKSHOP_CW);
      const coach = { id: v.coach_id, coach_number: v.coach_number };
      let k = 0;
      for (const sec of sections) {
        const outItems = [];
        for (const it of sec.items) {
          const out = { text: it.text, state: it.state, remark: it.remark || '' };
          if (it.state === 'defect') {
            const d = defectItems[k++];
            const prior = it.defect && have.has(Number(it.defect.defect_id)) ? it.defect : null;
            if (prior) out.defect = { defect_id: prior.defect_id, memo_number: prior.memo_number, shop_slug: prior.shop_slug, shop_name: prior.shop_name, severity: prior.severity };
            else {
              const r = await raiseDefect(conn, { coach, user: req.user, fromShop: shop, schedule: null, examinationId: null, visitId: v.id, defect: d });
              out.defect = { defect_id: r.defect_id, memo_number: r.memo_number, shop_slug: it.defect.shop_slug, shop_name: r.shop, severity: r.severity };
            }
          }
          outItems.push(out);
        }
        stored.push({ title: sec.title, items: outItems });
      }
    }
    await conn.query(`UPDATE workshop_visits SET ${phase}_sheet = ? WHERE id = ?`, [JSON.stringify({ sections: stored, remarks: String(remarks).slice(0, 2000), saved_at: new Date().toISOString(), saved_by: req.user.name }), v.id]);
    await conn.commit();
    res.json(await describe(await loadVisit(v.id), req.user));
  } catch (error) {
    await conn.rollback();
    console.error('Error saving visit sheet:', error);
    res.status(500).json({ error: 'Failed to save the check sheet' });
  } finally {
    conn.release();
  }
});

// PATCH /api/visits/:id/type  { visit_type, reason } - correct MOH / POH before it is locked.
// PCO may change it until PCO signs the incoming entry; after that only IC/TDH, with a reason, until the incoming sheet is signed.
router.patch('/:id/type', async (req, res) => {
  try {
    const v = await loadVisit(req.params.id);
    if (!v) return res.status(404).json({ error: 'Visit not found' });
    const type = req.body.visit_type;
    if (!['MOH', 'POH'].includes(type)) return res.status(400).json({ error: 'visit_type must be MOH or POH' });
    if (type === v.visit_type) return res.json(await describe(v, req.user));
    const signed = new Set((await loadSignatures(v.id)).map((x) => x.step_key));
    if (signed.has('in_sheet')) return res.status(409).json({ error: 'The incoming check sheet is signed; the overhaul type can no longer be changed.' });
    const reason = String(req.body.reason || '').trim();
    if (signed.has('in_pco')) {
      if (req.user.role !== 'IC_TDH') return res.status(403).json({ error: 'PCO has confirmed the type. Only IC/TDH can change it now.' });
      if (reason.length < 5) return res.status(400).json({ error: 'Give the reason for changing the overhaul type.' });
    } else if (!['PCO', 'IC_TDH'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Only PCO (or IC/TDH) chooses the overhaul type.' });
    }
    await db.query('UPDATE workshop_visits SET visit_type = ?, allowance_days = ?, incoming_sheet = NULL, remarks = ? WHERE id = ?',
      [type, SCHEDULES[type].workingDays, `${v.remarks ? `${v.remarks} | ` : ''}Type changed ${v.visit_type} -> ${type} by ${req.user.name} on ${ymd()}${reason ? `: ${reason}` : ''}`.slice(0, 1000), v.id]);
    await db.query('UPDATE coach_shop_assignments SET category = ? WHERE visit_id = ?', [type, v.id]);
    res.json(await describe(await loadVisit(v.id), req.user));
  } catch (error) { console.error('Error changing visit type:', error); res.status(500).json({ error: 'Failed to change the overhaul type' }); }
});

// POST /api/visits/:id/sign - digital signature of the next step (role-bound, password re-entered)
router.post('/:id/sign', async (req, res) => {
  try {
    const v = await loadVisit(req.params.id);
    if (!v) return res.status(404).json({ error: 'Visit not found' });
    if (v.status === COMPLETED) return res.status(409).json({ error: 'This visit is already complete.' });
    const sigs = await loadSignatures(v.id);
    const next = nextStep(sigs.map((s) => s.step_key));
    if (!next) return res.status(409).json({ error: 'Nothing left to sign.' });
    if (req.user.role !== next.role) {
      return res.status(403).json({ error: `The next signature is ${next.by} (${next.label}). You are signed in as ${req.user.role}.` });
    }
    const password = req.body.password;
    if (!password) return res.status(400).json({ error: 'Re-enter your password to sign.' });
    const [emp] = await db.query('SELECT id, employee_id, name, password FROM employees WHERE id = ?', [req.user.id]);
    if (!emp.length || !(await bcrypt.compare(String(password), emp[0].password))) return res.status(401).json({ error: 'Password incorrect - signature not recorded.' });

    // PCO consciously confirms POH / MOH: from this signature it is locked and every shop works to it.
    if (next.key === 'in_pco' && req.body.visit_type !== v.visit_type) return res.status(409).json({ error: `Confirm the overhaul type before signing. This coach is registered as ${v.visit_type}; select ${v.visit_type} to confirm, or change the type first.` });
    // Preconditions
    if (next.key === 'in_sheet' && !v.incoming_sheet) return res.status(409).json({ error: 'Save the incoming check sheet before signing it.' });
    if (next.key === 'out_sheet' && !v.outgoing_sheet) return res.status(409).json({ error: 'Save the outgoing check sheet before signing it.' });
    if (next.phase === 'outgoing' && (await openDefectCount(v.coach_id))) return res.status(409).json({ error: 'Open defects remain on this coach. Every shop must complete its memo before the coach can be released.' });

    const signedAt = new Date().toISOString();
    const prev = sigs.length ? sigs[sigs.length - 1].signature_hash : GENESIS;
    const pHash = payloadHash(payloadFor(v, next.key));
    const hash = signatureHash({ prevHash: prev, visitNo: v.visit_no, stepKey: next.key, role: next.role, employeeId: emp[0].employee_id, signedAt, payloadHash: pHash });

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query(
        `INSERT INTO visit_signatures (visit_id, step_key, role, signer_id, signer_name, signer_employee_id, signed_at, remarks, payload_hash, prev_hash, signature_hash)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [v.id, next.key, next.role, emp[0].id, emp[0].name, emp[0].employee_id, signedAt, req.body.remarks ? String(req.body.remarks).slice(0, 500) : null, pHash, prev, hash]);
      const after = nextStep([...sigs.map((s) => s.step_key), next.key]);
      const today = ymd();
      // PCO has entered the coach in the Incoming Register and sends it to the Carriage & Wagon Shop: from this moment it is
      // on the shop's Coaches list (the SSE must fill and sign the s3011 incoming sheet on it) and the shop's bell rings.
      if (next.key === 'in_pco') {
        const [held] = await conn.query('SELECT id FROM coach_shop_assignments WHERE visit_id = ?', [v.id]);
        if (!held.length) {
          await conn.query(
            `INSERT INTO coach_shop_assignments (coach_id, shop_slug, category, arrival_date, job, job_status, steps, visit_id, received_by)
             VALUES (?, ?, ?, ?, ?, 'Pending', ?, ?, ?)`,
            [v.coach_id, WORKSHOP_CW, v.visit_type, today, `${v.visit_type} - received from PCO, incoming check sheet (s3011) to be filled - ${v.visit_no}`, JSON.stringify(freshSteps()), v.id, emp[0].name]);
        }
        await notifyShops(conn, [WORKSHOP_CW], {
          type: 'coach_received', title: `Coach ${v.coach_number} (${v.visit_type}) sent to your shop by PCO`,
          body: `${v.visit_no}: open the incoming check sheet (s3011) and sign it.`, metadata: { visitId: v.id, coachId: v.coach_id },
        }, null, req.user.id);
      }
      if (next.key === 'in_ic') {
        const calendars = await loadCalendars();
        const allowance = SCHEDULES[v.visit_type].workingDays;
        const target = addWorkingDays(today, allowance, calendars);
        await conn.query('UPDATE workshop_visits SET accepted_on = ?, target_date = ?, allowance_days = ? WHERE id = ?', [today, target, allowance, v.id]);
        const [upd] = await conn.query("UPDATE coach_shop_assignments SET job_status = 'In progress', job = ? WHERE visit_id = ? AND status = 'Active'", [`${v.visit_type} overhaul - ${v.visit_no}`, v.id]);
        if (!upd.affectedRows) {
          await conn.query(
            `INSERT INTO coach_shop_assignments (coach_id, shop_slug, category, arrival_date, job, job_status, steps, visit_id, received_by)
             VALUES (?, ?, ?, ?, ?, 'In progress', ?, ?, ?)`,
            [v.coach_id, WORKSHOP_CW, v.visit_type, today, `${v.visit_type} overhaul - ${v.visit_no}`, JSON.stringify(freshSteps()), v.id, emp[0].name]);
        }
      }
      if (!after) {
        const outSig = sigs.find((s) => s.step_key === 'out_sheet');
        const sheet = parseJson(v.outgoing_sheet, { sections: [] });
        await conn.query("UPDATE workshop_visits SET status = ?, completed_on = ? WHERE id = ?", [COMPLETED, today, v.id]);
        await conn.query("UPDATE coach_shop_assignments SET status = 'Released', released_at = CURRENT_TIMESTAMP, job_status = 'Completed' WHERE visit_id = ?", [v.id]);
        await conn.query(
          `INSERT INTO coach_examinations (sheet_no, coach_id, schedule, examined_on, shop_slug, shop_name, examiner_id, examiner_name, examiner_role, fit, defects_count, remarks, sections, visit_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'SSE_CW_WS', 1, 0, ?, ?, ?)`,
          [`${v.visit_no}-OUT`, v.coach_id, v.visit_type, today, WORKSHOP_CW, shopBySlug(WORKSHOP_CW).name, outSig ? outSig.signer_id : null, outSig ? outSig.signer_name : emp[0].name,
            `${v.visit_type} completed and released through the outgoing register`, JSON.stringify(sheet.sections || []), v.id]);
      } else {
        await conn.query('UPDATE workshop_visits SET status = ? WHERE id = ?', [after.status, v.id]);
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      if (err.code === 'ER_DUP_ENTRY' || /UNIQUE/i.test(err.message)) return res.status(409).json({ error: 'This step was just signed by someone else.' });
      throw err;
    } finally {
      conn.release();
    }
    res.json(await describe(await loadVisit(v.id), req.user));
  } catch (error) {
    console.error('Error signing visit:', error);
    res.status(500).json({ error: 'Failed to record the signature' });
  }
});

// GET /api/visits/:id/verify
router.get('/:id/verify', async (req, res) => {
  try {
    const v = await loadVisit(req.params.id);
    if (!v) return res.status(404).json({ error: 'Visit not found' });
    res.json(verifyChain(v, await loadSignatures(v.id)));
  } catch (error) {
    res.status(500).json({ error: 'Failed to verify the signatures' });
  }
});

module.exports = router;
