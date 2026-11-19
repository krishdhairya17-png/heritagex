/**
 * Paint Shop Module Routes (Chapter 11, §2009/§2010, Annexure 3 / 3012 items 6–7)
 * Handles:
 *  - Scope decision & recommendation engine (Procedure A vs Procedure C)
 *  - PNT-ENTRY check sheet gate
 *  - Strict sequential stage tracking with live min-cure countdown
 *  - Conflict guard (blocks starting stage if sanding/carpentry/electrical open on coach)
 *  - Measured DFT readings (min 3 per coat with validation)
 *  - Colour master & First Class custom schemes
 *  - Coach markings (CSC-970) with auto-computed TDH return date
 *  - PNT-OUT quality check & mandatory exterior hose water-tightness test
 *  - Stores & paint materials integration
 *  - Passports, notifications and shop stats
 */

const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const router = express.Router();
const db = require('../config/db');
const { verifyToken, loadShopSlug } = require('../middleware/authMiddleware');
const { PNT_ENTRY_ITEMS, PNT_OUT_ITEMS } = require('../config/sheetTemplates');
const { notifyShops } = require('../lib/notify');
const { isYmd, ymd, addDays } = require('../lib/helpers');

router.use(verifyToken);

const SSE_ROLES = ['SSE_PAINT', 'SSE', 'SSE_CW_WS'];
const PRIVILEGED_ROLES = ['MASTER', 'ADMIN', 'DME', 'AME', 'IC_TDH', 'DIRECTOR', 'PCO'];

async function getActorShop(user) {
  const slug = await loadShopSlug(user);
  return slug || user.shop_slug || '';
}

async function isPaintSse(user) {
  if (user.role === 'SSE_PAINT') return true;
  const slug = await getActorShop(user);
  return user.role === 'SSE' && (slug === 'paint-shop' || slug === 'painting');
}

async function canRead(user) {
  if (PRIVILEGED_ROLES.includes(user.role)) return true;
  return isPaintSse(user);
}

// ---------- 1. Coaches in workshop eligible for painting
router.get('/coaches', async (req, res) => {
  try {
    if (!(await canRead(req.user))) {
      return res.status(403).json({ error: 'Access denied: Paint Shop visibility restricted.' });
    }

    const [rows] = await db.query(`
      SELECT v.id AS visit_id, v.visit_no, v.visit_type, v.status AS visit_status, v.arrival_date,
             c.id AS coach_id, c.coach_number, c.coach_type, c.built_year, c.is_heritage, c.heritage_listed,
             c.unesco_permission_ref,
             pj.id AS job_id, pj.procedure_type, pj.status AS paint_status, pj.current_stage,
             pj.recommended_procedure, pj.started_at, pj.completed_at
      FROM workshop_visits v
      JOIN coaches c ON c.id = v.coach_id
      LEFT JOIN paint_jobs pj ON pj.visit_id = v.id
      WHERE v.status <> 'COMPLETED'
        AND EXISTS (SELECT 1 FROM visit_signatures s WHERE s.visit_id = v.id AND s.step_key = 'in_pco')
      ORDER BY v.id DESC
    `);

    res.json(rows);
  } catch (err) {
    console.error('paint coaches:', err);
    res.status(500).json({ error: 'Failed to load coaches for Paint Shop' });
  }
});

// ---------- 2. Paint Jobs: Recommendation engine & Creation
router.post('/jobs', async (req, res) => {
  try {
    if (!(await isPaintSse(req.user)) && !['MASTER', 'ADMIN', 'IC_TDH'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Only Paint Shop SSE or IC/TDH can create or configure a paint job.' });
    }

    const { visit_id, coach_id, procedure_type, decision_reason, corrosion_extensive } = req.body;
    if (!visit_id || !coach_id) {
      return res.status(400).json({ error: 'visit_id and coach_id are required.' });
    }

    const [coachRows] = await db.query('SELECT * FROM coaches WHERE id = ?', [coach_id]);
    if (!coachRows.length) return res.status(404).json({ error: 'Coach not found.' });
    const coach = coachRows[0];

    const [visitRows] = await db.query('SELECT * FROM workshop_visits WHERE id = ?', [visit_id]);
    if (!visitRows.length) return res.status(404).json({ error: 'Visit not found.' });
    const visit = visitRows[0];

    // Read incoming sheet s3011 answers if present
    let s3011 = null;
    try {
      s3011 = typeof visit.incoming_sheet === 'string' ? JSON.parse(visit.incoming_sheet) : visit.incoming_sheet;
    } catch (_) {}

    // Recommendation Engine (§1101, §2010):
    // 1. MOH & alternate POH -> Procedure C
    // 2. Heavy POH every 48-54 months (or wooden coach) -> Procedure A
    // 3. Extensive corrosion -> Procedure A
    let recommended = 'C';
    let reason = 'MOH / Intermediate POH schedule';

    const isWooden = /wooden/i.test(coach.notes || '') || coach.built_year < 1980;
    if (corrosion_extensive || req.body.corrosion_extensive) {
      recommended = 'A';
      reason = 'Extensive corrosion requiring complete strip to bare metal';
    } else if (visit.visit_type === 'POH' && isWooden) {
      recommended = 'A';
      reason = 'Wooden-bodied coach 4-yearly heavy POH overhaul';
    } else if (visit.visit_type === 'POH') {
      // Check last Procedure A date
      const [lastA] = await db.query(
        "SELECT completed_at FROM paint_jobs WHERE coach_id = ? AND procedure_type = 'A' AND status IN ('PAINTING_COMPLETE', 'HANDED_BACK') ORDER BY id DESC LIMIT 1",
        [coach.id]
      );
      if (!lastA.length) {
        recommended = 'A';
        reason = 'No prior Procedure A on record (48-54 month cycle)';
      }
    }

    const chosenProcedure = procedure_type || recommended;
    if (chosenProcedure !== recommended && !decision_reason) {
      return res.status(400).json({ error: 'An override of the recommended painting procedure requires a documented decision reason.' });
    }

    // Auto compute TDH return date marking (month/year)
    // MOH: +12 months, POH: +24 months (or +48 for heavy)
    const arrival = visit.arrival_date ? new Date(visit.arrival_date) : new Date();
    const returnMonths = chosenProcedure === 'A' ? 48 : visit.visit_type === 'POH' ? 24 : 12;
    const returnDateObj = new Date(arrival.getFullYear(), arrival.getMonth() + returnMonths, 1);
    const returnDateMarking = `${String(returnDateObj.getMonth() + 1).padStart(2, '0')}/${returnDateObj.getFullYear()}`;

    // Check if job already exists
    const [existing] = await db.query('SELECT * FROM paint_jobs WHERE visit_id = ?', [visit_id]);
    let jobId;
    if (existing.length) {
      jobId = existing[0].id;
      await db.query(`
        UPDATE paint_jobs 
        SET procedure_type = ?, recommended_procedure = ?, recommendation_reason = ?,
            decided_by = ?, decision_reason = ?, corrosion_extensive = ?, return_date_marking = ?
        WHERE id = ?
      `, [chosenProcedure, recommended, reason, req.user.name, decision_reason || null, corrosion_extensive ? 1 : 0, returnDateMarking, jobId]);
    } else {
      const [r] = await db.query(`
        INSERT INTO paint_jobs (coach_id, visit_id, procedure_type, recommended_procedure, recommendation_reason, decided_by, decision_reason, corrosion_extensive, status, return_date_marking)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'AWAITING_ENTRY', ?)
      `, [coach_id, visit_id, chosenProcedure, recommended, reason, req.user.name, decision_reason || null, corrosion_extensive ? 1 : 0, returnDateMarking]);
      jobId = r.insertId;
    }

    res.status(201).json({
      id: jobId,
      coach_id,
      visit_id,
      procedure_type: chosenProcedure,
      recommended_procedure: recommended,
      recommendation_reason: reason,
      return_date_marking: returnDateMarking,
      status: 'AWAITING_ENTRY'
    });
  } catch (err) {
    console.error('create paint job:', err);
    res.status(500).json({ error: 'Failed to create paint job' });
  }
});

// ---------- 3. Job Details & Stage Progress
router.get('/jobs/:id', async (req, res) => {
  try {
    if (!(await canRead(req.user))) {
      return res.status(403).json({ error: 'Access denied: Paint Shop visibility restricted.' });
    }

    const [jobs] = await db.query(`
      SELECT pj.*, c.coach_number, c.coach_type, c.built_year, c.is_heritage, c.heritage_listed, c.unesco_permission_ref,
             v.visit_no, v.visit_type, v.arrival_date
      FROM paint_jobs pj
      JOIN coaches c ON c.id = pj.coach_id
      LEFT JOIN workshop_visits v ON v.id = pj.visit_id
      WHERE pj.id = ?
    `, [req.params.id]);

    if (!jobs.length) return res.status(404).json({ error: 'Paint job not found' });
    const job = jobs[0];

    // Load stages for procedure
    const [templateStages] = await db.query(
      'SELECT * FROM paint_procedure_stages WHERE procedure_id = ? ORDER BY stage_no',
      [job.procedure_type]
    );

    const [stageRecords] = await db.query(
      'SELECT * FROM paint_stage_records WHERE job_id = ? ORDER BY stage_no',
      [job.id]
    );

    // Load DFT readings
    const [dftReadings] = await db.query(`
      SELECT d.*, sr.stage_no 
      FROM paint_stage_dft_readings d
      JOIN paint_stage_records sr ON sr.id = d.stage_record_id
      WHERE sr.job_id = ?
      ORDER BY sr.stage_no, d.reading_no
    `, [job.id]);

    // Load Markings
    const [markings] = await db.query('SELECT * FROM coach_markings WHERE job_id = ? OR coach_id = ? ORDER BY id DESC LIMIT 1', [job.id, job.coach_id]);

    // Check conflict status with other shops
    let conflict = null;
    const [openLines] = await db.query(`
      SELECT l.*, c.coach_number, s.name AS shop_name
      FROM dpr_lines l
      JOIN coaches c ON c.id = l.coach_id
      LEFT JOIN dpr_days d ON d.id = l.day_id
      LEFT JOIN technicians t ON t.id = l.tech_id
      WHERE l.coach_id = ? 
        AND l.withdrawn = 0
        AND l.status IN ('Started', 'In progress', 'Held up')
        AND l.shop_slug NOT IN ('paint-shop', 'painting')
        AND (l.work_name LIKE '%sand%' OR l.work_name LIKE '%carpent%' OR l.work_name LIKE '%weld%' OR l.work_name LIKE '%electric%' OR l.work_name LIKE '%plumb%')
    `, [job.coach_id]);

    if (openLines.length > 0) {
      conflict = {
        has_conflict: true,
        conflicting_lines: openLines.map((l) => ({
          shop: l.shop_slug,
          work_name: l.work_name,
          date: l.work_date,
          status: l.status
        }))
      };
    }

    res.json({
      job,
      templateStages,
      stageRecords,
      dftReadings,
      markings: markings[0] || null,
      conflict
    });
  } catch (err) {
    console.error('get paint job:', err);
    res.status(500).json({ error: 'Failed to load paint job details' });
  }
});

// ---------- 4. Entry Gate Check Sheet (PNT-ENTRY)
router.post('/jobs/:id/entry-check', async (req, res) => {
  try {
    if (!(await isPaintSse(req.user))) {
      return res.status(403).json({ error: 'Only the SSE of the Paint Shop can sign the entry gate sheet.' });
    }

    const { password, sheet } = req.body;
    if (!password) return res.status(400).json({ error: 'Password confirmation is required to sign.' });

    const [emp] = await db.query('SELECT password FROM employees WHERE id = ?', [req.user.id]);
    if (!emp.length || !(await bcrypt.compare(String(password), emp[0].password))) {
      return res.status(401).json({ error: 'Incorrect password. Entry gate check was not signed.' });
    }

    const [jobs] = await db.query('SELECT * FROM paint_jobs WHERE id = ?', [req.params.id]);
    if (!jobs.length) return res.status(404).json({ error: 'Paint job not found.' });
    const job = jobs[0];

    // All 9 items must be checked
    const submittedSheet = sheet || {};
    const missing = PNT_ENTRY_ITEMS.filter((item, idx) => !submittedSheet[`item_${idx}`]);
    if (missing.length > 0) {
      return res.status(400).json({
        error: 'All entry gate check points must be confirmed and ticked before coach can enter the Paint Shop (§1101, §1102, §2009/§2010 check #10).',
        missing
      });
    }

    // Initialize stage records for the chosen procedure
    // Clear any old stage records if procedure was changed (e.g. A→C) to avoid stale procedure_id on records
    const [oldStages] = await db.query('SELECT id, procedure_id FROM paint_stage_records WHERE job_id = ? LIMIT 1', [job.id]);
    if (oldStages.length && oldStages[0].procedure_id !== job.procedure_type) {
      await db.query('DELETE FROM paint_stage_records WHERE job_id = ?', [job.id]);
    }

    const [stages] = await db.query(
      'SELECT * FROM paint_procedure_stages WHERE procedure_id = ? ORDER BY stage_no',
      [job.procedure_type]
    );

    for (const st of stages) {
      const [existingSt] = await db.query(
        'SELECT id FROM paint_stage_records WHERE job_id = ? AND stage_no = ?',
        [job.id, st.stage_no]
      );
      if (!existingSt.length) {
        await db.query(`
          INSERT INTO paint_stage_records (job_id, procedure_id, stage_no, stage_name, status)
          VALUES (?, ?, ?, ?, 'PENDING')
        `, [job.id, job.procedure_type, st.stage_no, st.day_label]);
      }
    }

    // Set first stage ready
    await db.query(`
      UPDATE paint_jobs 
      SET status = 'IN_PAINT_SHOP', current_stage = 1, started_at = CURRENT_TIMESTAMP, pnt_entry_sheet = ?
      WHERE id = ?
    `, [JSON.stringify(submittedSheet), job.id]);

    await notifyShops(db, ['carriage-wagon', 'pco'], {
      type: 'paint',
      title: `Coach received in Paint Shop: Entry gate check completed`,
      body: `Procedure ${job.procedure_type} initiated by ${req.user.name}`,
      metadata: { jobId: job.id }
    }, 'paint-shop', req.user.id);

    res.json({ ok: true, status: 'IN_PAINT_SHOP', current_stage: 1 });
  } catch (err) {
    console.error('entry check:', err);
    res.status(500).json({ error: 'Failed to process entry check' });
  }
});

// ---------- 5. Start Stage (with Conflict Guard & Min-Cure Countdown)
router.post('/jobs/:id/stages/:stageNo/start', async (req, res) => {
  try {
    if (!(await isPaintSse(req.user))) {
      return res.status(403).json({ error: 'Only Paint Shop SSE can advance paint stages.' });
    }

    const stageNo = Number(req.params.stageNo);
    const [jobs] = await db.query('SELECT * FROM paint_jobs WHERE id = ?', [req.params.id]);
    if (!jobs.length) return res.status(404).json({ error: 'Job not found' });
    const job = jobs[0];

    // Conflict Guard (§2009/§2010 no-overlap rule)
    const [openLines] = await db.query(`
      SELECT l.*, c.coach_number
      FROM dpr_lines l
      JOIN coaches c ON c.id = l.coach_id
      WHERE l.coach_id = ? 
        AND l.withdrawn = 0
        AND l.status IN ('Started', 'In progress', 'Held up')
        AND l.shop_slug NOT IN ('paint-shop', 'painting')
        AND (l.work_name LIKE '%sand%' OR l.work_name LIKE '%carpent%' OR l.work_name LIKE '%weld%' OR l.work_name LIKE '%electric%' OR l.work_name LIKE '%plumb%')
    `, [job.coach_id]);

    if (openLines.length > 0 && !req.body.override_reason) {
      const shopNames = [...new Set(openLines.map((l) => l.shop_slug))].join(', ');
      return res.status(409).json({
        error: `Conflict Guard: Active dust-producing or mechanical work open in [${shopNames}] for this coach. Paint tasks must not overlap (§2009/§2010). An override reason is required.`,
        conflicting_lines: openLines.map((l) => ({ shop: l.shop_slug, work: l.work_name }))
      });
    }

    if (openLines.length > 0 && req.body.override_reason) {
      await notifyShops(db, ['carriage-wagon', 'administration'], {
        type: 'paint_conflict',
        title: `Paint Shop Conflict Override on Coach`,
        body: `SSE/Paint initiated Stage ${stageNo} despite open lines in other shops. Reason: ${req.body.override_reason}`,
        metadata: { jobId: job.id, stageNo }
      }, 'paint-shop', req.user.id);
    }

    // Strictly sequential: previous stage must be signed
    if (stageNo > 1) {
      const [prevStage] = await db.query(
        'SELECT * FROM paint_stage_records WHERE job_id = ? AND stage_no = ?',
        [job.id, stageNo - 1]
      );
      if (!prevStage.length || prevStage[0].status !== 'COMPLETED') {
        return res.status(400).json({ error: `Stage ${stageNo - 1} must be completed and signed before Stage ${stageNo} can start.` });
      }

      // Min-cure interval countdown check
      if (prevStage[0].cured_until) {
        const cureTime = new Date(prevStage[0].cured_until).getTime();
        const now = Date.now();
        if (now < cureTime && !req.body.cure_override_reason) {
          const diffMinutes = Math.ceil((cureTime - now) / (1000 * 60));
          return res.status(400).json({
            error: `Cure interval not elapsed: Stage ${stageNo - 1} must cure until ${prevStage[0].cured_until} (${diffMinutes} minutes remaining). Sufficient drying is mandatory (§1108, §1109).`,
            cured_until: prevStage[0].cured_until
          });
        }
      }
    }

    await db.query(`
      UPDATE paint_stage_records 
      SET status = 'IN_PROGRESS', started_at = CURRENT_TIMESTAMP
      WHERE job_id = ? AND stage_no = ?
    `, [job.id, stageNo]);

    await db.query('UPDATE paint_jobs SET current_stage = ?, status = ? WHERE id = ?', [stageNo, 'IN_PAINT_SHOP', job.id]);

    res.json({ ok: true, stage_no: stageNo, status: 'IN_PROGRESS' });
  } catch (err) {
    console.error('start stage:', err);
    res.status(500).json({ error: 'Failed to start stage' });
  }
});

// ---------- 6. Record DFT Readings (Min 3 readings, validation against spec)
router.post('/jobs/:id/stages/:stageNo/readings', async (req, res) => {
  try {
    if (!(await isPaintSse(req.user))) {
      return res.status(403).json({ error: 'Only Paint Shop SSE can record DFT readings.' });
    }

    const stageNo = Number(req.params.stageNo);
    const { readings } = req.body; // array of { location_name, dft_um }
    if (!Array.isArray(readings) || readings.length < 3) {
      return res.status(400).json({ error: 'At least 3 measured DFT readings per coat are required (e.g. left side, right side, roof/end) (§1108, §1109).' });
    }

    const [stages] = await db.query(
      'SELECT sr.id, ps.min_dft_um FROM paint_stage_records sr JOIN paint_procedure_stages ps ON ps.procedure_id = sr.procedure_id AND ps.stage_no = sr.stage_no WHERE sr.job_id = ? AND sr.stage_no = ?',
      [req.params.id, stageNo]
    );
    if (!stages.length) return res.status(404).json({ error: 'Stage record not found' });
    const stageRecordId = stages[0].id;
    const minDft = Number(stages[0].min_dft_um || 0);

    let hasFail = false;
    let readingNo = 0;
    for (const r of readings) {
      readingNo += 1;
      const val = Number(r.dft_um || 0);
      const isPass = minDft === 0 || val >= minDft;
      if (!isPass) hasFail = true;

      await db.query(`
        INSERT INTO paint_stage_dft_readings (stage_record_id, reading_no, location_name, dft_um, min_dft_um, is_pass, measured_by)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [stageRecordId, readingNo, r.location_name || `Point ${readingNo}`, val, minDft, isPass ? 1 : 0, req.user.name]);
    }

    if (hasFail) {
      await notifyShops(db, ['paint-shop'], {
        type: 'dft_out_of_spec',
        title: `DFT Below Spec Alert: Stage ${stageNo}`,
        body: `One or more DFT readings were below the required ${minDft} µm minimum. Additional coat or touch-up may be required.`,
        metadata: { jobId: req.params.id, stageNo }
      }, 'paint-shop', req.user.id);
    }

    res.json({ ok: true, count: readings.length, has_fail: hasFail });
  } catch (err) {
    console.error('dft readings:', err);
    res.status(500).json({ error: 'Failed to record DFT readings' });
  }
});

// ---------- 7. Stage Sign-off (with password confirmed electronic signature)
router.post('/jobs/:id/stages/:stageNo/sign', async (req, res) => {
  try {
    if (!(await isPaintSse(req.user))) {
      return res.status(403).json({ error: 'Only Paint Shop SSE can sign stage completion.' });
    }

    const stageNo = Number(req.params.stageNo);
    const { password, remarks, abrasive_grade_used, coats_applied, petroleum_solvent_swab, paint_remover_used } = req.body;
    if (!password) return res.status(400).json({ error: 'Password confirmation is required to sign stage completion.' });

    const [emp] = await db.query('SELECT password FROM employees WHERE id = ?', [req.user.id]);
    if (!emp.length || !(await bcrypt.compare(String(password), emp[0].password))) {
      return res.status(401).json({ error: 'Incorrect password. Stage was not signed.' });
    }

    const [stages] = await db.query(`
      SELECT sr.*, ps.min_cure_hours, ps.min_dft_um, pj.id AS procedure_type, pj.total_stages
      FROM paint_stage_records sr
      JOIN paint_procedure_stages ps ON ps.procedure_id = sr.procedure_id AND ps.stage_no = sr.stage_no
      JOIN paint_procedures pj ON pj.id = sr.procedure_id
      WHERE sr.job_id = ? AND sr.stage_no = ?
    `, [req.params.id, stageNo]);

    if (!stages.length) return res.status(404).json({ error: 'Stage record not found' });
    const stage = stages[0];

    // Procedure A Stage 1 requirement: solvent swab confirmation
    if (stage.procedure_type === 'A' && stageNo === 1 && !petroleum_solvent_swab) {
      return res.status(400).json({ error: 'Procedure A Stage 1 requires confirmation of petroleum-hydrocarbon solvent to IS:1745 swab to remove wax and grease (§1108).' });
    }

    // Check DFT readings if min_dft_um > 0
    if (stage.min_dft_um > 0) {
      const [readings] = await db.query(
        'SELECT COUNT(*) AS n FROM paint_stage_dft_readings WHERE stage_record_id = ?',
        [stage.id]
      );
      if (Number(readings[0].n) < 3) {
        return res.status(400).json({ error: `Stage ${stageNo} requires at least 3 measured DFT readings recorded before sign-off.` });
      }
    }

    // Compute cure end time in ISO UTC
    const cureHours = Number(stage.min_cure_hours || 0);
    const curedUntil = cureHours > 0 ? new Date(Date.now() + cureHours * 60 * 60 * 1000).toISOString() : null;

    // Check pale colour coats warning
    const coats = Number(coats_applied || 1);
    const paleWarning = stageNo === 9 && coats < 2;

    const signatureHash = crypto.createHash('sha256').update(`${req.params.id}-${stageNo}-${req.user.employee_id}-${Date.now()}`).digest('hex');

    await db.query(`
      UPDATE paint_stage_records 
      SET status = 'COMPLETED', ended_at = CURRENT_TIMESTAMP, cured_until = ?,
          abrasive_grade_used = ?, petroleum_solvent_swab = ?, paint_remover_used = ?,
          coats_applied = ?, pale_colour_warning = ?, signed_by_name = ?, signed_by_emp = ?,
          signed_at = CURRENT_TIMESTAMP, signature_hash = ?, remarks = ?
      WHERE id = ?
    `, [curedUntil, abrasive_grade_used || null, petroleum_solvent_swab ? 1 : 0, paint_remover_used || null, coats, paleWarning ? 1 : 0, req.user.name, req.user.employee_id, signatureHash, remarks || null, stage.id]);

    const isFinalStage = stageNo >= stage.total_stages;
    const nextStatus = isFinalStage ? 'QUALITY_CHECK' : cureHours > 0 ? 'CURING' : 'IN_PAINT_SHOP';

    await db.query('UPDATE paint_jobs SET status = ?, stage_can_start_at = ? WHERE id = ?', [nextStatus, curedUntil, req.params.id]);

    res.json({
      ok: true,
      stage_no: stageNo,
      status: 'COMPLETED',
      cured_until: curedUntil,
      is_final: isFinalStage,
      pale_colour_warning: paleWarning
    });
  } catch (err) {
    console.error('sign stage:', err);
    res.status(500).json({ error: 'Failed to sign stage' });
  }
});

// ---------- 8. Coach Markings (RDSO drawing CSC-970)
router.get('/jobs/:id/markings', async (req, res) => {
  try {
    const [jobs] = await db.query('SELECT * FROM paint_jobs WHERE id = ?', [req.params.id]);
    if (!jobs.length) return res.status(404).json({ error: 'Job not found' });
    const job = jobs[0];

    const [rows] = await db.query('SELECT * FROM coach_markings WHERE job_id = ? OR coach_id = ? ORDER BY id DESC LIMIT 1', [job.id, job.coach_id]);
    if (rows.length) return res.json(rows[0]);

    // Default template from coach
    const [coaches] = await db.query('SELECT * FROM coaches WHERE id = ?', [job.coach_id]);
    const coach = coaches[0] || {};

    res.json({
      coach_id: job.coach_id,
      job_id: job.id,
      coach_number: coach.coach_number,
      owning_railway: 'NFR / DHR',
      class_code: coach.coach_type && coach.coach_type.startsWith('FC') ? 'I' : 'II',
      compartment_words: 'Passenger',
      mechanical_code: coach.coach_type || 'FCZ',
      seating_capacity: coach.seating_capacity || 18,
      tare_weight_t: 7.5,
      carrying_capacity_t: 1.5,
      return_date: job.return_date_marking || '11/2027',
      drawing_ref: 'CSC-970'
    });
  } catch (err) {
    console.error('get markings:', err);
    res.status(500).json({ error: 'Failed to get markings' });
  }
});

router.post('/jobs/:id/markings', async (req, res) => {
  try {
    if (!(await isPaintSse(req.user))) {
      return res.status(403).json({ error: 'Only Paint Shop SSE can save coach markings.' });
    }

    const { coach_number, class_code, compartment_words, mechanical_code, seating_capacity, tare_weight_t, carrying_capacity_t, return_date, drawing_ref } = req.body;

    // Validation rules (§1107):
    // Coach number: no leading 0, no trailing 'A'
    if (/^0|[a-zA-Z]$/.test(String(coach_number || '').trim())) {
      return res.status(400).json({ error: 'Invalid coach number format: must not have a leading "0" prefix or alphabetical suffix (§1107).' });
    }

    // Tare weight / carrying capacity: positive numbers with at most 1 decimal
    const tare = Number(tare_weight_t);
    const cap = Number(carrying_capacity_t);
    if (isNaN(tare) || tare <= 0 || isNaN(cap) || cap < 0) {
      return res.status(400).json({ error: 'Tare weight and luggage capacity must be positive numbers (one decimal place) (§1107).' });
    }

    // Return date: MM/YYYY format
    if (!/^\d{2}\/\d{4}$/.test(String(return_date || '').trim())) {
      return res.status(400).json({ error: 'Return date must follow MM/YYYY format (e.g. 11/2027).' });
    }

    const [jobs] = await db.query('SELECT * FROM paint_jobs WHERE id = ?', [req.params.id]);
    if (!jobs.length) return res.status(404).json({ error: 'Job not found' });
    const job = jobs[0];

    const [existing] = await db.query('SELECT id FROM coach_markings WHERE job_id = ?', [job.id]);
    if (existing.length) {
      await db.query(`
        UPDATE coach_markings 
        SET coach_number = ?, class_code = ?, compartment_words = ?, mechanical_code = ?,
            seating_capacity = ?, tare_weight_t = ?, carrying_capacity_t = ?, return_date = ?,
            drawing_ref = ?, confirmed_by_sse = ?, confirmed_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [coach_number, class_code, compartment_words || null, mechanical_code, seating_capacity, tare, cap, return_date, drawing_ref || 'CSC-970', req.user.name, existing[0].id]);
    } else {
      await db.query(`
        INSERT INTO coach_markings (coach_id, job_id, coach_number, class_code, compartment_words, mechanical_code, seating_capacity, tare_weight_t, carrying_capacity_t, return_date, drawing_ref, confirmed_by_sse, confirmed_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `, [job.coach_id, job.id, coach_number, class_code, compartment_words || null, mechanical_code, seating_capacity, tare, cap, return_date, drawing_ref || 'CSC-970', req.user.name]);
    }

    await db.query('UPDATE paint_jobs SET return_date_marking = ? WHERE id = ?', [return_date, job.id]);

    res.json({ ok: true, return_date });
  } catch (err) {
    console.error('save markings:', err);
    res.status(500).json({ error: 'Failed to save coach markings' });
  }
});

// ---------- 9. Final Quality Check Sheet (PNT-OUT) & Water-Tightness Test
router.post('/jobs/:id/outgoing-check', async (req, res) => {
  try {
    if (!(await isPaintSse(req.user))) {
      return res.status(403).json({ error: 'Only Paint Shop SSE can sign the final quality check sheet.' });
    }

    const { password, sheet, water_tightness_test_result, water_test_tester, seat_numbers_type, notices_type } = req.body;
    if (!password) return res.status(400).json({ error: 'Password confirmation is required.' });

    const [emp] = await db.query('SELECT password FROM employees WHERE id = ?', [req.user.id]);
    if (!emp.length || !(await bcrypt.compare(String(password), emp[0].password))) {
      return res.status(401).json({ error: 'Incorrect password.' });
    }

    // Water tightness test check (Mandatory Check #13 before traffic release)
    if (water_tightness_test_result !== 'PASSED') {
      await notifyShops(db, ['paint-shop'], {
        type: 'water_test_failed',
        title: 'Exterior Hose Water-Tightness Test Failed',
        body: 'Water test failed. Release to traffic blocked until leaks are rectified and retested (Check #13, §2009/§2010).',
        metadata: { jobId: req.params.id }
      }, 'paint-shop', req.user.id);

      return res.status(400).json({
        error: 'Exterior hose-pipe water-tightness test MUST be PASSED before final painting sign-off and release (Check #13).'
      });
    }

    // Interior signage compliance (§1106)
    if (seat_numbers_type === 'hand_painted' || notices_type === 'hand_painted') {
      return res.status(400).json({
        error: 'Hand-painted seat numbers or notices are strictly non-compliant (§1106). Metal disks must be used for seat numbering and pre-printed vinyl for safety/informational notices.'
      });
    }

    // Validate all items in PNT_OUT_ITEMS
    const submittedSheet = sheet || {};
    const missing = PNT_OUT_ITEMS.filter((item, idx) => !submittedSheet[`item_${idx}`]);
    if (missing.length > 0) {
      return res.status(400).json({
        error: 'All final paint quality points must be verified and checked (§2009/§2010 check #10, #11, #13).',
        missing
      });
    }

    await db.query(`
      UPDATE paint_jobs 
      SET status = 'PAINTING_COMPLETE', pnt_out_sheet = ?, water_tightness_test_result = 'PASSED',
          water_test_tester = ?, water_test_time = CURRENT_TIMESTAMP, completed_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [JSON.stringify(submittedSheet), water_test_tester || req.user.name, req.params.id]);

    await notifyShops(db, ['carriage-wagon', 'erecting', 'pco'], {
      type: 'painting_complete',
      title: 'Painting Complete: Coach ready for seat fitting and final assembly',
      body: `Quality check passed and hose water-tightness test confirmed by ${req.user.name}.`,
      metadata: { jobId: req.params.id }
    }, 'paint-shop', req.user.id);

    res.json({ ok: true, status: 'PAINTING_COMPLETE' });
  } catch (err) {
    console.error('outgoing check:', err);
    res.status(500).json({ error: 'Failed to process outgoing quality check' });
  }
});

// ---------- 10. Hand back to Erecting
router.post('/jobs/:id/hand-back', async (req, res) => {
  try {
    if (!(await isPaintSse(req.user))) {
      return res.status(403).json({ error: 'Only Paint Shop SSE can hand back the coach.' });
    }

    const [jobs] = await db.query('SELECT * FROM paint_jobs WHERE id = ?', [req.params.id]);
    if (!jobs.length) return res.status(404).json({ error: 'Job not found' });
    if (jobs[0].status !== 'PAINTING_COMPLETE') {
      return res.status(400).json({ error: 'Final quality check and water test must be completed before handing back.' });
    }

    await db.query(`
      UPDATE paint_jobs 
      SET status = 'HANDED_BACK', handed_back_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [req.params.id]);

    await notifyShops(db, ['erecting'], {
      type: 'paint_handback',
      title: 'Coach Handed Back from Paint Shop',
      body: 'Ready for seat installation, final fittings, and trammel verification.',
      metadata: { jobId: req.params.id }
    }, 'paint-shop', req.user.id);

    res.json({ ok: true, status: 'HANDED_BACK' });
  } catch (err) {
    console.error('hand back:', err);
    res.status(500).json({ error: 'Failed to hand back coach' });
  }
});

// ---------- 11. Stores & Materials Integration (§1102)
router.get('/materials', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM paint_materials ORDER BY category, material_name');
    res.json(rows);
  } catch (err) {
    console.error('get materials:', err);
    res.status(500).json({ error: 'Failed to load paint materials' });
  }
});

router.post('/materials/indent', async (req, res) => {
  try {
    if (!(await isPaintSse(req.user))) {
      return res.status(403).json({ error: 'Only Paint Shop SSE can raise material indents.' });
    }

    const { material_id, qty, remarks } = req.body;
    const amount = Number(qty);
    if (!material_id || isNaN(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Valid material and quantity are required.' });
    }

    const [matRows] = await db.query('SELECT * FROM paint_materials WHERE id = ?', [material_id]);
    if (!matRows.length) return res.status(404).json({ error: 'Material not found.' });
    const mat = matRows[0];

    const [r] = await db.query(`
      INSERT INTO paint_material_transactions (material_id, tx_type, qty, remarks)
      VALUES (?, 'INDENT', ?, ?)
    `, [material_id, amount, remarks || null]);

    await notifyShops(db, ['admin-stores'], {
      type: 'material_indent',
      title: `Paint Shop Material Indent: ${mat.material_name} (${mat.pl_number})`,
      body: `Requested: ${amount} ${mat.unit}. Notes: ${remarks || 'None'}`,
      metadata: { transactionId: r.insertId }
    }, 'paint-shop', req.user.id);

    res.status(201).json({ ok: true, indent_id: r.insertId });
  } catch (err) {
    console.error('material indent:', err);
    res.status(500).json({ error: 'Failed to raise material indent' });
  }
});

// ---------- 12. Colours & Schemes Master (§1105)
router.get('/colours', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM paint_colours ORDER BY id');
    res.json(rows);
  } catch (err) {
    console.error('colours:', err);
    res.status(500).json({ error: 'Failed to load colours master' });
  }
});

// ---------- 13. Paint Shop Statistics (§3.13)
router.get('/stats', async (req, res) => {
  try {
    if (!(await canRead(req.user))) {
      return res.status(403).json({ error: 'Access denied: Paint Shop statistics restricted.' });
    }

    const [completed] = await db.query("SELECT COUNT(*) AS n FROM paint_jobs WHERE status IN ('PAINTING_COMPLETE', 'HANDED_BACK')");
    const [inProgress] = await db.query("SELECT COUNT(*) AS n FROM paint_jobs WHERE status IN ('IN_PAINT_SHOP', 'CURING', 'QUALITY_CHECK')");
    const [dftFails] = await db.query('SELECT COUNT(*) AS n FROM paint_stage_dft_readings WHERE is_pass = 0');
    const [procCounts] = await db.query('SELECT procedure_type, COUNT(*) AS count FROM paint_jobs GROUP BY procedure_type');
    const [labour] = await db.query(`
      SELECT COALESCE(SUM(hours), 0) AS total_hours, COUNT(DISTINCT tech_id) AS techs_count 
      FROM dpr_lines 
      WHERE shop_slug IN ('paint-shop', 'painting') AND withdrawn = 0
    `);

    res.json({
      coaches_painted_total: Number(completed[0].n),
      coaches_in_progress: Number(inProgress[0].n),
      dft_out_of_spec_count: Number(dftFails[0].n),
      procedure_breakdown: procCounts,
      total_labour_hours: Number(labour[0].total_hours),
      active_painters_count: Number(labour[0].techs_count)
    });
  } catch (err) {
    console.error('paint stats:', err);
    res.status(500).json({ error: 'Failed to load statistics' });
  }
});

module.exports = router;
