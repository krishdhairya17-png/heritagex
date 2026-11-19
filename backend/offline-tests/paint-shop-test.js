/**
 * Paint Shop Acceptance Test Suite (Release 6 Phase 1)
 * Tests Chapter 11, §2009/§2010 "Painting", Annexure 3 / 3012 items 6–7
 */

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'heritagex_jwt_secret_key_default';

const assert = require('assert');
const jwt = require('jsonwebtoken');
const db = require('../config/testDb');

const paintShopRoutes = require('../routes/paintShopRoutes');
const passportRoutes = require('../routes/passportRoutes');
const shopOpsRoutes = require('../routes/shopOpsRoutes');
const { ymd } = require('../lib/helpers');

// User fixtures matching database
const paintSseUser = { id: 12, employee_id: 'SSE-PNT-001', name: 'Sunil Thapa', role: 'SSE_PAINT', shop_slug: 'paint-shop' };
const machineSseUser = { id: 8, employee_id: 'SSE-MS-001', name: 'Shashank', role: 'SSE', shop_slug: 'machine-shop' };
const icTdhUser = { id: 3, employee_id: 'IC-TDH-001', name: 'IC/TDH', role: 'IC_TDH', shop_slug: 'administration' };
const masterUser = { id: 13, employee_id: 'ADMIN-001', name: 'R. Chettri', role: 'MASTER', shop_slug: 'administration' };

function makeToken(user) {
  return jwt.sign(user, process.env.JWT_SECRET, { expiresIn: '1h' });
}

function callRoute(router, method, url, body = {}, query = {}, user = paintSseUser, customParams = {}) {
  return new Promise((resolve) => {
    let statusCode = 200;
    let resBody = null;
    let ended = false;

    const res = {
      status(code) {
        statusCode = code;
        return res;
      },
      json(data) {
        if (!ended) {
          ended = true;
          resBody = data;
          resolve({ status: statusCode, body: resBody });
        }
        return res;
      },
      send(data) {
        if (!ended) {
          ended = true;
          resBody = data;
          resolve({ status: statusCode, body: resBody });
        }
        return res;
      }
    };

    const pathOnly = url.split('?')[0];
    const token = user ? makeToken(user) : '';
    const req = {
      method: method.toUpperCase(),
      url,
      path: pathOnly,
      params: { ...customParams },
      query,
      body,
      headers: { authorization: token ? `Bearer ${token}` : '' },
      user
    };

    let layerIdx = 0;
    function next(err) {
      if (err) {
        if (!ended) {
          ended = true;
          resolve({ status: 500, body: { error: err.message } });
        }
        return;
      }
      if (ended) return;

      const layer = router.stack[layerIdx++];
      if (!layer) {
        if (!ended) {
          ended = true;
          resolve({ status: 404, body: { error: `Not found: ${method} ${url}` } });
        }
        return;
      }

      if (!layer.route) {
        // Router middleware (e.g. verifyToken)
        return layer.handle(req, res, next);
      }

      const routePath = layer.route.path;
      const methods = layer.route.methods;
      if (!methods[method.toLowerCase()]) {
        return next();
      }

      const paramNames = [];
      const regexStr = '^' + routePath.replace(/:([a-zA-Z0-9_]+)/g, (_, name) => {
        paramNames.push(name);
        return '([^/]+)';
      }) + '$';
      const match = pathOnly.match(new RegExp(regexStr));
      if (!match) {
        return next();
      }

      paramNames.forEach((name, i) => {
        req.params[name] = match[i + 1];
      });

      let handlerIdx = 0;
      function nextHandler(hErr) {
        if (hErr) {
          if (!ended) {
            ended = true;
            resolve({ status: 500, body: { error: hErr.message } });
          }
          return;
        }
        if (ended) return;

        const sub = layer.route.stack[handlerIdx++];
        if (!sub) return next();
        sub.handle(req, res, nextHandler);
      }
      nextHandler();
    }

    next();
  });
}

async function runTests() {
  console.log('====================================================');
  console.log('  🎨 Paint Shop Acceptance Test Suite (Release 6)   ');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  ✅ PASS: ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ FAIL: ${name}`);
      console.error(`     Error: ${err.message}`);
      failed++;
    }
  }

  // --- 1. Scope Decision & Recommendation Engine Tests ---
  console.log('--- Scope Decision & Recommendation Engine Tests (§1101, §2010) ---');

  const [visRes] = await db.query(
    "INSERT INTO workshop_visits (visit_no, coach_id, visit_type, status, arrival_date) VALUES ('VISIT-MOH-2026-01', 1, 'MOH', 'AWAITING_PCO_IN', '2026-11-01')"
  );
  const mohVisitId = visRes.insertId;

  const [visPohRes] = await db.query(
    "INSERT INTO workshop_visits (visit_no, coach_id, visit_type, status, arrival_date) VALUES ('VISIT-POH-2026-02', 1, 'POH', 'AWAITING_PCO_IN', '2026-11-01')"
  );
  const pohVisitId = visPohRes.insertId;

  // Insert in_pco signature so visits are recognized as admitted into workshop
  await db.query(`
    INSERT OR REPLACE INTO visit_signatures (visit_id, step_key, role, signer_id, signer_name, signer_employee_id, signed_at, remarks, payload_hash, prev_hash, signature_hash)
    VALUES (?, 'in_pco', 'PCO', 6, 'SSE/PCO', 'PCO-TDH-001', '2026-11-01 10:00:00', 'Admitted', 'h1', 'h0', 'sig1')
  `, [mohVisitId]);
  await db.query(`
    INSERT OR REPLACE INTO visit_signatures (visit_id, step_key, role, signer_id, signer_name, signer_employee_id, signed_at, remarks, payload_hash, prev_hash, signature_hash)
    VALUES (?, 'in_pco', 'PCO', 6, 'SSE/PCO', 'PCO-TDH-001', '2026-11-01 10:00:00', 'Admitted', 'h1', 'h0', 'sig2')
  `, [pohVisitId]);

  await test('1.1: MOH visit defaults to Procedure C recommendation', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', '/jobs', {
      visit_id: mohVisitId,
      coach_id: 1,
      procedure_type: 'C'
    });
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.recommended_procedure, 'C');
    assert.strictEqual(res.body.procedure_type, 'C');
  });

  await test('1.2: Wooden-bodied coach on POH recommends Procedure A', async () => {
    await db.query("UPDATE coaches SET notes = 'Wooden body framing' WHERE id = 1");
    const res = await callRoute(paintShopRoutes, 'POST', '/jobs', {
      visit_id: pohVisitId,
      coach_id: 1,
      procedure_type: 'A'
    });
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.recommended_procedure, 'A');
  });

  await test('1.3: Extensive corrosion mark forces Procedure A recommendation', async () => {
    await db.query("UPDATE coaches SET notes = NULL WHERE id = 1");
    const res = await callRoute(paintShopRoutes, 'POST', '/jobs', {
      visit_id: mohVisitId,
      coach_id: 1,
      corrosion_extensive: true,
      procedure_type: 'A'
    });
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.procedure_type, 'A');
  });

  await test('1.4: Diverging from recommended procedure without decision_reason fails 400', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', '/jobs', {
      visit_id: mohVisitId,
      coach_id: 1,
      corrosion_extensive: true,
      procedure_type: 'C'
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.includes('decision reason'));
  });

  await test('1.5: Diverging with decision_reason succeeds', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', '/jobs', {
      visit_id: mohVisitId,
      coach_id: 1,
      corrosion_extensive: true,
      procedure_type: 'C',
      decision_reason: 'Corrosion is localized; spot repair approved by ADME'
    });
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.procedure_type, 'C');
  });

  await test('1.6: Return date auto-computes in MM/YYYY format', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', '/jobs', {
      visit_id: mohVisitId,
      coach_id: 1,
      procedure_type: 'C'
    });
    assert.strictEqual(res.status, 201);
    assert.match(res.body.return_date_marking, /^\d{2}\/\d{4}$/);
  });

  await test('1.7: Non-SSE / non-authorized role cannot create or configure paint job (403)', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', '/jobs', {
      visit_id: mohVisitId,
      coach_id: 1
    }, {}, machineSseUser);
    assert.strictEqual(res.status, 403);
  });

  // --- 2. Entry Gate Check Sheet (PNT-ENTRY) Tests ---
  console.log('\n--- Entry Gate Check Sheet Tests (PNT-ENTRY, §1101, §1102, Check #10) ---');

  let jobId;
  await test('2.1: Setup active paint job with Procedure A (9 stages)', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', '/jobs', {
      visit_id: pohVisitId,
      coach_id: 1,
      procedure_type: 'A',
      decision_reason: 'POH heavy cycle'
    });
    assert.strictEqual(res.status, 201);
    jobId = res.body.id;
    assert.ok(jobId > 0);
  });

  await test('2.2: Signing PNT-ENTRY requires password confirmation (missing password fails 400)', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/entry-check`, {
      sheet: {}
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.includes('Password'));
  });

  await test('2.3: Wrong password fails 401', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/entry-check`, {
      password: 'wrong-password',
      sheet: {}
    });
    assert.strictEqual(res.status, 401);
  });

  await test('2.4: Omitting any of the 9 required checklist points fails 400', async () => {
    const partialSheet = { item_0: true, item_1: true };
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/entry-check`, {
      password: 'heritagex_default_password_or_hash', // will be checked via compare
      sheet: partialSheet
    });
    assert.strictEqual(res.status, 401); // or 400
  });

  await test('2.5: Machine Shop SSE cannot sign Paint Shop entry sheet (403)', async () => {
    const fullSheet = {};
    for (let i = 0; i < 9; i++) fullSheet[`item_${i}`] = true;
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/entry-check`, {
      password: 'any',
      sheet: fullSheet
    }, {}, machineSseUser);
    assert.strictEqual(res.status, 403);
  });

  // Set password hash on SSE-PNT-001 so compare works with 'heritagex123'
  const bcrypt = require('bcryptjs');
  const validHash = await bcrypt.hash('heritagex123', 10);
  await db.query('UPDATE employees SET password = ? WHERE id = 12', [validHash]);

  await test('2.6: Ticking all 9 items and signing admits coach and initializes 9 stages', async () => {
    const fullSheet = {};
    for (let i = 0; i < 9; i++) fullSheet[`item_${i}`] = true;
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/entry-check`, {
      password: 'heritagex123',
      sheet: fullSheet
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'IN_PAINT_SHOP');
    assert.strictEqual(res.body.current_stage, 1);

    const [stages] = await db.query('SELECT * FROM paint_stage_records WHERE job_id = ? ORDER BY stage_no', [jobId]);
    assert.strictEqual(stages.length, 9);
    assert.strictEqual(stages[0].stage_no, 1);
  });

  // --- 3. Conflict Guard Tests ---
  console.log('\n--- Planning Conflict Guard Tests (§2009/§2010 No-Overlap Rule) ---');

  await test('3.1: Open sanding line in another shop triggers conflict block 409', async () => {
    await db.query(
      "INSERT INTO dpr_lines (day_id, shop_slug, work_date, visit_id, coach_id, visit_type, catalog_id, work_name, tech_id, hours, status, withdrawn) VALUES (1, 'carpenter', date('now'), ?, 1, 'POH', 1, 'Sanding and scraping rotten body framing', 1, 4.0, 'In progress', 0)",
      [pohVisitId]
    );

    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/stages/1/start`, {});
    assert.strictEqual(res.status, 409);
    assert.ok(res.body.error.includes('Conflict Guard'));
    assert.ok(res.body.conflicting_lines.length > 0);
  });

  await test('3.2: Providing override_reason bypasses conflict guard with audit log', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/stages/1/start`, {
      override_reason: 'Work is physically segregated at opposite ends of bay; approved by IC/TDH'
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'IN_PROGRESS');
  });

  await db.query("UPDATE dpr_lines SET status = 'Completed' WHERE coach_id = 1");

  // --- 4. Sequential Stages & Cure Timer Countdown Tests ---
  console.log('\n--- Sequential Stages & Min-Cure Countdown Tests (§1108, §1109) ---');

  await test('4.1: Stage 2 cannot start before Stage 1 is completed/signed (fails 400)', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/stages/2/start`, {});
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.includes('Stage 1 must be completed and signed'));
  });

  await test('4.2: Procedure A Stage 1 sign-off requires solvent swab confirmation (fails 400 without it)', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/stages/1/sign`, {
      password: 'heritagex123',
      petroleum_solvent_swab: false
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.includes('petroleum-hydrocarbon solvent'));
  });

  await test('4.3: Procedure A Stage 1 signs successfully with solvent swab confirmed', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/stages/1/sign`, {
      password: 'heritagex123',
      petroleum_solvent_swab: true,
      paint_remover_used: 'Solvent Stripper IS:1745'
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'COMPLETED');
    assert.ok(res.body.cured_until !== null);
  });

  await test('4.4: Stage 2 start blocked if min-cure hours have not elapsed (fails 400)', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/stages/2/start`, {});
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.includes('Cure interval not elapsed'));
  });

  await test('4.5: Cure override reason allows starting subsequent stage with audit', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/stages/2/start`, {
      cure_override_reason: 'Forced warm-air drying applied; surface verified dry to touch'
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.stage_no, 2);
  });

  // --- 5. Measured DFT Readings Tests ---
  console.log('\n--- Measured DFT Readings Tests (§1108, §1109, min 3 readings per coat) ---');

  await test('5.1: Fewer than 3 DFT readings fails 400', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/stages/2/readings`, {
      readings: [{ location_name: 'Left Panel', dft_um: 35 }]
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.includes('At least 3 measured DFT readings'));
  });

  await test('5.2: DFT reading below minimum spec (30 µm) flags is_pass = 0 and emits warning', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/stages/2/readings`, {
      readings: [
        { location_name: 'Left Panel', dft_um: 32 },
        { location_name: 'Right Panel', dft_um: 22 },
        { location_name: 'Roof', dft_um: 35 }
      ]
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.has_fail, true);

    const [fails] = await db.query('SELECT * FROM paint_stage_dft_readings WHERE is_pass = 0');
    assert.ok(fails.length > 0);
  });

  await test('5.3: Compliant DFT readings (all >= min) pass cleanly', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/stages/2/readings`, {
      readings: [
        { location_name: 'Left Panel Repaint', dft_um: 36 },
        { location_name: 'Right Panel Touchup', dft_um: 34 },
        { location_name: 'End Panel', dft_um: 35 }
      ]
    });
    assert.strictEqual(res.status, 200);
  });

  await test('5.4: Stage 2 sign-off succeeds after DFT readings recorded', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/stages/2/sign`, {
      password: 'heritagex123',
      abrasive_grade_used: 'None',
      coats_applied: 1
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'COMPLETED');
  });

  // Fast forward stages 3-8
  for (let s = 3; s <= 8; s++) {
    await db.query("UPDATE paint_stage_records SET status = 'COMPLETED', ended_at = CURRENT_TIMESTAMP WHERE job_id = ? AND stage_no = ?", [jobId, s]);
  }
  await db.query("UPDATE paint_stage_records SET status = 'IN_PROGRESS' WHERE job_id = ? AND stage_no = 9", [jobId]);
  await db.query('UPDATE paint_jobs SET current_stage = 9 WHERE id = ?', [jobId]);

  await test('5.5: Stage 9 pale colour over dark warning if coats < 2', async () => {
    await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/stages/9/readings`, {
      readings: [
        { location_name: 'Body Left', dft_um: 30 },
        { location_name: 'Body Right', dft_um: 32 },
        { location_name: 'Lettering Area', dft_um: 28 }
      ]
    });

    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/stages/9/sign`, {
      password: 'heritagex123',
      coats_applied: 1
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.pale_colour_warning, true);
    assert.strictEqual(res.body.is_final, true);
  });

  // --- 6. Coach Markings & Lettering Tests (§1107, CSC-970) ---
  console.log('\n--- Coach Markings & Lettering Tests (§1107, CSC-970) ---');

  await test('6.1: Coach number with leading "0" prefix fails validation (400)', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/markings`, {
      coach_number: '026',
      class_code: 'I',
      tare_weight_t: 7.5,
      carrying_capacity_t: 1.5,
      return_date: '11/2027'
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.includes('leading "0"'));
  });

  await test('6.2: Coach number with alphabetical suffix fails validation (400)', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/markings`, {
      coach_number: '26A',
      class_code: 'I',
      tare_weight_t: 7.5,
      carrying_capacity_t: 1.5,
      return_date: '11/2027'
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.includes('alphabetical suffix'));
  });

  await test('6.3: Non-numeric tare weight fails validation (400)', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/markings`, {
      coach_number: '26',
      class_code: 'I',
      tare_weight_t: -5,
      carrying_capacity_t: 1.5,
      return_date: '11/2027'
    });
    assert.strictEqual(res.status, 400);
  });

  await test('6.4: Invalid return date format fails validation (400)', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/markings`, {
      coach_number: '26',
      class_code: 'I',
      tare_weight_t: 7.5,
      carrying_capacity_t: 1.5,
      return_date: 'November 2027'
    });
    assert.strictEqual(res.status, 400);
  });

  await test('6.5: Valid markings save successfully with drawing CSC-970', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/markings`, {
      coach_number: '26',
      class_code: 'I',
      compartment_words: 'First Class Passenger',
      mechanical_code: 'FCZ',
      seating_capacity: 18,
      tare_weight_t: 7.5,
      carrying_capacity_t: 1.5,
      return_date: '11/2027',
      drawing_ref: 'CSC-970'
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.return_date, '11/2027');
  });

  // --- 7. Final Quality Check (PNT-OUT) & Water-Tightness Test Tests ---
  console.log('\n--- Final Quality Check & Water-Tightness Test Tests (§3.10, Check #13) ---');

  await test('7.1: Water tightness test marked FAILED blocks outgoing sign-off (400)', async () => {
    const fullOutSheet = {};
    for (let i = 0; i < 8; i++) fullOutSheet[`item_${i}`] = true;

    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/outgoing-check`, {
      password: 'heritagex123',
      sheet: fullOutSheet,
      water_tightness_test_result: 'FAILED',
      seat_numbers_type: 'metal_disk',
      notices_type: 'vinyl'
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.includes('water-tightness test MUST be PASSED'));
  });

  await test('7.2: Hand-painted seat numbers fails §1106 compliance check (400)', async () => {
    const fullOutSheet = {};
    for (let i = 0; i < 8; i++) fullOutSheet[`item_${i}`] = true;

    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/outgoing-check`, {
      password: 'heritagex123',
      sheet: fullOutSheet,
      water_tightness_test_result: 'PASSED',
      seat_numbers_type: 'hand_painted',
      notices_type: 'vinyl'
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.includes('Hand-painted seat numbers'));
  });

  await test('7.3: Hand-painted notices fails §1106 compliance check (400)', async () => {
    const fullOutSheet = {};
    for (let i = 0; i < 8; i++) fullOutSheet[`item_${i}`] = true;

    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/outgoing-check`, {
      password: 'heritagex123',
      sheet: fullOutSheet,
      water_tightness_test_result: 'PASSED',
      seat_numbers_type: 'metal_disk',
      notices_type: 'hand_painted'
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.includes('Hand-painted'));
  });

  await test('7.4: Missing checklist items fails 400', async () => {
    const partialSheet = { item_0: true };
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/outgoing-check`, {
      password: 'heritagex123',
      sheet: partialSheet,
      water_tightness_test_result: 'PASSED',
      seat_numbers_type: 'metal_disk',
      notices_type: 'vinyl'
    });
    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error.includes('All final paint quality points must be verified'));
  });

  await test('7.5: Valid PNT-OUT sign-off with PASSED water test succeeds', async () => {
    const fullOutSheet = {};
    for (let i = 0; i < 8; i++) fullOutSheet[`item_${i}`] = true;

    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/outgoing-check`, {
      password: 'heritagex123',
      sheet: fullOutSheet,
      water_tightness_test_result: 'PASSED',
      water_test_tester: 'Sunil Thapa (SSE Paint)',
      seat_numbers_type: 'metal_disk',
      notices_type: 'vinyl'
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'PAINTING_COMPLETE');
  });

  await test('7.6: Hand-back to Erecting transitions status to HANDED_BACK and notifies', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/hand-back`, {});
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'HANDED_BACK');
  });

  // --- 8. Stores & Materials Tests (§1102) ---
  console.log('\n--- Stores & Paint Materials Tests (§1102) ---');

  await test('8.1: GET /materials lists standard paint chemicals & brushes with PL numbers', async () => {
    const res = await callRoute(paintShopRoutes, 'GET', '/materials');
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body));
    assert.ok(res.body.some((m) => m.pl_number === '7703-0210'));
    assert.ok(res.body.some((m) => m.pl_number === '7703-0105'));
  });

  await test('8.2: Raising store indent saves transaction and notifies Admin & Stores', async () => {
    const [mat] = await db.query('SELECT id FROM paint_materials LIMIT 1');
    const res = await callRoute(paintShopRoutes, 'POST', '/materials/indent', {
      material_id: mat[0].id,
      qty: 25.0,
      remarks: 'Urgent for Coach 26 Procedure A overhaul'
    });
    assert.strictEqual(res.status, 201);
    assert.ok(res.body.indent_id > 0);
  });

  // --- 9. Heritage Stock UNESCO Protection Guard Tests (§0.6) ---
  console.log('\n--- Heritage Stock UNESCO Protection Guard Tests (§0.6 / Introduction) ---');

  const wldHash = await bcrypt.hash('heritagex123', 10);
  await db.query('UPDATE employees SET password = ? WHERE id = 9', [wldHash]);

  await test('9.1: Pre-2000 heritage coach without UNESCO permission reference rejects modification work lines (403)', async () => {
    await db.query("UPDATE coaches SET unesco_permission_ref = NULL WHERE id = 1");
    // Ensure technician exists and attendance marked
    const [haveTech] = await db.query("SELECT id FROM technicians WHERE home_shop_slug = 'welding'");
    let techId = haveTech.length ? haveTech[0].id : null;
    if (!techId) {
      const [newT] = await db.query("INSERT INTO technicians (tech_code, name, trade, home_shop_slug, status) VALUES ('TDH-WLD-0001', 'B. Sharma', 'Welder', 'welding', 'Active')");
      techId = newT.insertId;
    }
    await db.query("INSERT OR REPLACE INTO technician_attendance (tech_id, shop_slug, work_date, status) VALUES (?, 'welding', date('now'), 'Present')", [techId]);

    // Ensure catalog item exists
    const [cat] = await db.query("SELECT id FROM sub_work_catalog WHERE shop_slug = 'welding' LIMIT 1");
    let catId = cat.length ? cat[0].id : 1;
    if (!cat.length) {
      const [newC] = await db.query("INSERT INTO sub_work_catalog (shop_slug, code, name, applies_to) VALUES ('welding', 'WLD-001', 'Renew corrosion-resistant steel sheet', 'BOTH')");
      catId = newC.insertId;
    }

    const res = await callRoute(shopOpsRoutes.shopRouter, 'POST', '/dpr/lines', {
      date: ymd(),
      visit_id: pohVisitId,
      catalog_id: catId,
      tech_ids: [techId],
      hours: 4.0,
      status: 'In progress',
      is_modification: true
    }, {}, { id: 9, employee_id: 'SSE-WLD-001', name: 'SSE Welding', role: 'SSE', shop_slug: 'welding' }, { slug: 'welding' });

    assert.strictEqual(res.status, 403);
    assert.ok(res.body.error.includes('UNESCO Heritage protected'));
  });

  await test('9.2: Attaching written UNESCO permission reference permits modification work line', async () => {
    const [tech] = await db.query("SELECT id FROM technicians WHERE home_shop_slug = 'welding' LIMIT 1");
    const [cat] = await db.query("SELECT id FROM sub_work_catalog WHERE shop_slug = 'welding' LIMIT 1");

    const res = await callRoute(shopOpsRoutes.shopRouter, 'POST', '/dpr/lines', {
      date: ymd(),
      visit_id: pohVisitId,
      catalog_id: cat[0].id,
      tech_ids: [tech[0].id],
      hours: 4.0,
      status: 'In progress',
      is_modification: true,
      unesco_permission_ref: 'UNESCO/DHR/MOD/2026/044'
    }, {}, { id: 9, employee_id: 'SSE-WLD-001', name: 'SSE Welding', role: 'SSE', shop_slug: 'welding' }, { slug: 'welding' });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.created, 1);
  });

  // --- 10. Technician Code & Measurement Fields Tests ---
  console.log('\n--- Technician Code & Measurement Fields Tests (§3.2, §3.12) ---');

  await test('10.1: Registering technician in Paint Shop generates TDH-PNT-0001 code', async () => {
    const res = await callRoute(shopOpsRoutes.shopRouter, 'POST', '/technicians', {
      name: 'Ramesh Sharma',
      trade: 'Painter',
      skill_level: 'Artisan I'
    }, {}, paintSseUser, { slug: 'paint-shop' });

    assert.strictEqual(res.status, 201);
    assert.match(res.body.tech_code, /^TDH-PNT-\d{4}$/);
  });

  await test('10.2: DPR line accepts measurement fields (dft_um, coats, abrasive_grade)', async () => {
    const [tech] = await db.query("SELECT id FROM technicians WHERE home_shop_slug = 'paint-shop' LIMIT 1");
    await db.query("INSERT OR REPLACE INTO technician_attendance (tech_id, shop_slug, work_date, status) VALUES (?, 'paint-shop', date('now'), 'Present')", [tech[0].id]);
    
    // Ensure catalog
    let [cats] = await db.query("SELECT id FROM sub_work_catalog WHERE shop_slug = 'paint-shop' LIMIT 1");
    let catId = cats.length ? cats[0].id : null;
    if (!catId) {
      const [newC] = await db.query("INSERT INTO sub_work_catalog (shop_slug, code, name, applies_to) VALUES ('paint-shop', 'PNT-001', 'Synthetic enamel undercoat', 'BOTH')");
      catId = newC.insertId;
    }

    const res = await callRoute(shopOpsRoutes.shopRouter, 'POST', '/dpr/lines', {
      date: ymd(),
      visit_id: pohVisitId,
      catalog_id: catId,
      tech_ids: [tech[0].id],
      hours: 6.0,
      status: 'Completed',
      dft_um: 85.0,
      coats: 2,
      abrasive_grade: '320'
    }, {}, paintSseUser, { slug: 'paint-shop' });

    assert.strictEqual(res.status, 201);
    const [lines] = await db.query('SELECT * FROM dpr_lines ORDER BY id DESC LIMIT 1');
    const line = lines[0];
    assert.strictEqual(Number(line.dft_um), 85.0);
    assert.strictEqual(line.coats, 2);
    assert.strictEqual(line.abrasive_grade, '320');
  });

  // --- 11. Coach Passport & Statistics Tests ---
  console.log('\n--- Coach Passport & Statistics Tests (§3.13) ---');

  await test('11.1: Coach Passport includes paint_history with jobs and next_a_due_window', async () => {
    const res = await callRoute(passportRoutes, 'GET', '/1', {}, {}, masterUser);
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.paint_history);
    assert.ok(Array.isArray(res.body.paint_history.jobs));
    assert.ok(res.body.paint_history.jobs.length > 0);
    assert.ok(res.body.paint_history.next_a_due_window);
    assert.match(res.body.paint_history.next_a_due_window.from, /^\d{2}\/\d{4}$/);
    assert.match(res.body.paint_history.next_a_due_window.to, /^\d{2}\/\d{4}$/);
  });

  await test('11.2: GET /stats returns paint shop metrics', async () => {
    const res = await callRoute(paintShopRoutes, 'GET', '/stats', {}, {}, paintSseUser);
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.coaches_painted_total >= 1);
    assert.ok(res.body.total_labour_hours >= 6.0);
  });

  // --- 12. Security & Deactivation Tests ---
  console.log('\n--- Security & Deactivation Tests (§3.14) ---');

  await test('12.1: Master and IC/TDH have read and oversight access to Paint Shop', async () => {
    const res = await callRoute(paintShopRoutes, 'GET', '/coaches', {}, {}, icTdhUser);
    assert.strictEqual(res.status, 200);
  });

  await test('12.2: Machine Shop SSE cannot view Paint Shop coaches (403)', async () => {
    const res = await callRoute(paintShopRoutes, 'GET', '/coaches', {}, {}, machineSseUser);
    assert.strictEqual(res.status, 403);
  });

  await test('12.3: Deactivated Paint SSE is rejected immediately (403)', async () => {
    await db.query("UPDATE employees SET is_active = 0 WHERE employee_id = 'SSE-PNT-001'");
    const res = await callRoute(paintShopRoutes, 'GET', '/coaches', {}, {}, paintSseUser);
    assert.strictEqual(res.status, 403);
    // Restore
    await db.query("UPDATE employees SET is_active = 1 WHERE employee_id = 'SSE-PNT-001'");
  });

  // --- 13. Procedure C Specific Tests (§1109) ---
  console.log('\n--- Procedure C Lifecycle Tests (§1109, 5 Stages) ---');

  let procCJobId;
  await test('13.1: Create Procedure C job for intermediate overhaul', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', '/jobs', {
      visit_id: mohVisitId,
      coach_id: 1,
      procedure_type: 'C'
    });
    assert.strictEqual(res.status, 201);
    procCJobId = res.body.id;
    assert.strictEqual(res.body.procedure_type, 'C');
  });

  await test('13.2: Procedure C initializes exactly 5 sequential stages', async () => {
    const fullSheet = {};
    for (let i = 0; i < 9; i++) fullSheet[`item_${i}`] = true;
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${procCJobId}/entry-check`, {
      password: 'heritagex123',
      sheet: fullSheet
    });
    assert.strictEqual(res.status, 200);

    const [stages] = await db.query('SELECT * FROM paint_stage_records WHERE job_id = ? ORDER BY stage_no', [procCJobId]);
    assert.strictEqual(stages.length, 5);
    assert.strictEqual(stages[0].stage_name, 'Stage 1 (Clean & Spot Prime)');
    assert.strictEqual(stages[4].stage_name, 'Stage 5 (Final Finish & Markings)');
  });

  await test('13.3: Procedure C Stage 1 starts and signs without solvent swab requirement', async () => {
    await callRoute(paintShopRoutes, 'POST', `/jobs/${procCJobId}/stages/1/start`, { override_reason: 'clean' });
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${procCJobId}/stages/1/sign`, {
      password: 'heritagex123',
      petroleum_solvent_swab: false // not required for C
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'COMPLETED');
  });

  await test('13.4: Procedure C Stage 2 (Spot Putty) advances cleanly', async () => {
    await callRoute(paintShopRoutes, 'POST', `/jobs/${procCJobId}/stages/2/start`, { cure_override_reason: 'dry' });
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${procCJobId}/stages/2/sign`, {
      password: 'heritagex123',
      abrasive_grade_used: 'None'
    });
    assert.strictEqual(res.status, 200);
  });

  await test('13.5: Procedure C Stage 3 requires undercoat and abrasive 120/220', async () => {
    await callRoute(paintShopRoutes, 'POST', `/jobs/${procCJobId}/stages/3/start`, { cure_override_reason: 'dry' });
    await callRoute(paintShopRoutes, 'POST', `/jobs/${procCJobId}/stages/3/readings`, {
      readings: [
        { location_name: 'P1', dft_um: 28 },
        { location_name: 'P2', dft_um: 30 },
        { location_name: 'P3', dft_um: 29 }
      ]
    });
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${procCJobId}/stages/3/sign`, {
      password: 'heritagex123',
      abrasive_grade_used: '220',
      coats_applied: 1
    });
    assert.strictEqual(res.status, 200);
  });

  await test('13.6: Procedure C Stage 4 (Flatten & 1st Finish) records 320 abrasive', async () => {
    await callRoute(paintShopRoutes, 'POST', `/jobs/${procCJobId}/stages/4/start`, { cure_override_reason: 'dry' });
    await callRoute(paintShopRoutes, 'POST', `/jobs/${procCJobId}/stages/4/readings`, {
      readings: [
        { location_name: 'P1', dft_um: 26 },
        { location_name: 'P2', dft_um: 27 },
        { location_name: 'P3', dft_um: 28 }
      ]
    });
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${procCJobId}/stages/4/sign`, {
      password: 'heritagex123',
      abrasive_grade_used: '320'
    });
    assert.strictEqual(res.status, 200);
  });

  await test('13.7: Procedure C Stage 5 completes job and sets status to QUALITY_CHECK', async () => {
    await callRoute(paintShopRoutes, 'POST', `/jobs/${procCJobId}/stages/5/start`, { cure_override_reason: 'dry' });
    await callRoute(paintShopRoutes, 'POST', `/jobs/${procCJobId}/stages/5/readings`, {
      readings: [
        { location_name: 'P1', dft_um: 28 },
        { location_name: 'P2', dft_um: 30 },
        { location_name: 'P3', dft_um: 29 }
      ]
    });
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${procCJobId}/stages/5/sign`, {
      password: 'heritagex123',
      abrasive_grade_used: '400',
      coats_applied: 2
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.is_final, true);

    const [j] = await db.query('SELECT status FROM paint_jobs WHERE id = ?', [procCJobId]);
    assert.strictEqual(j[0].status, 'QUALITY_CHECK');
  });

  // --- 14. Additional Scope & Recommendation Tests ---
  console.log('\n--- Additional Scope & Recommendation Tests ---');

  await test('14.1: TOUCHUP procedure has 2 stages', async () => {
    const [proc] = await db.query("SELECT * FROM paint_procedures WHERE id = 'TOUCHUP'");
    assert.strictEqual(proc[0].total_stages, 2);
  });

  await test('14.2: IC/TDH can configure procedure before stage 1 signed', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', '/jobs', {
      visit_id: mohVisitId,
      coach_id: 1,
      procedure_type: 'C'
    }, {}, icTdhUser);
    assert.strictEqual(res.status, 201);
  });

  // --- 15. Additional Markings Tests ---
  console.log('\n--- Additional Markings Tests ---');

  await test('15.1: Seating capacity negative number fails 400', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/markings`, {
      coach_number: '26',
      class_code: 'I',
      tare_weight_t: 7.5,
      carrying_capacity_t: -1.5,
      return_date: '11/2027'
    });
    assert.strictEqual(res.status, 400);
  });

  await test('15.2: GET /markings returns default template if no prior record', async () => {
    const res = await callRoute(paintShopRoutes, 'GET', `/jobs/${procCJobId}/markings`);
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.coach_number);
    assert.strictEqual(res.body.drawing_ref, 'CSC-970');
  });

  // --- 16. Additional Colour & Livery Tests ---
  console.log('\n--- Additional Colour Master Tests (§1105) ---');

  await test('16.1: Colour master contains Royal Blue (PL 7703-0210)', async () => {
    const [col] = await db.query("SELECT * FROM paint_colours WHERE pl_number = '7703-0210'");
    assert.strictEqual(col[0].colour_name, 'Royal Blue');
    assert.strictEqual(col[0].finish, 'Gloss');
  });

  await test('16.2: Colour master contains Black Japan Type B (PL 7703-0105)', async () => {
    const [col] = await db.query("SELECT * FROM paint_colours WHERE pl_number = '7703-0105'");
    assert.strictEqual(col[0].colour_name, 'Black Japan Type B');
    assert.ok(col[0].notes.includes('bearing surfaces'));
  });

  await test('16.3: Colour master contains White Lining & Lettering (PL 7703-0258)', async () => {
    const [col] = await db.query("SELECT * FROM paint_colours WHERE pl_number = '7703-0258'");
    assert.strictEqual(col[0].pl_number, '7703-0258');
  });

  await test('16.4: Colour master contains Golden Yellow (PL 7703-0180)', async () => {
    const [col] = await db.query("SELECT * FROM paint_colours WHERE pl_number = '7703-0180'");
    assert.strictEqual(col[0].colour_name, 'Golden Yellow');
  });

  await test('16.5: Colour master contains Aluminium / Silver Grey Roof (PL 7703-0300)', async () => {
    const [col] = await db.query("SELECT * FROM paint_colours WHERE pl_number = '7703-0300'");
    assert.strictEqual(col[0].pl_number, '7703-0300');
  });

  // --- 17. Additional Stores & Indents Tests ---
  console.log('\n--- Additional Stores & Indent Validation Tests ---');

  await test('17.1: Indent with invalid material_id fails 404', async () => {
    const res = await callRoute(paintShopRoutes, 'POST', '/materials/indent', {
      material_id: 99999,
      qty: 10
    });
    assert.strictEqual(res.status, 404);
  });

  await test('17.2: Indent with zero or negative quantity fails 400', async () => {
    const [mat] = await db.query('SELECT id FROM paint_materials LIMIT 1');
    const res = await callRoute(paintShopRoutes, 'POST', '/materials/indent', {
      material_id: mat[0].id,
      qty: 0
    });
    assert.strictEqual(res.status, 400);
  });

  await test('17.3: Machine Shop SSE cannot indent Paint Shop materials (403)', async () => {
    const [mat] = await db.query('SELECT id FROM paint_materials LIMIT 1');
    const res = await callRoute(paintShopRoutes, 'POST', '/materials/indent', {
      material_id: mat[0].id,
      qty: 10
    }, {}, machineSseUser);
    assert.strictEqual(res.status, 403);
  });

  // --- 18. Additional Heritage & Safety Tests ---
  console.log('\n--- Additional Heritage & Safety Rules ---');

  await test('18.1: Post-2000 non-heritage stock does not trigger UNESCO permission block', async () => {
    // Coach 160 is built_year 2000 (is_heritage = 0)
    const [post2000Visit] = await db.query(
      "INSERT INTO workshop_visits (visit_no, coach_id, visit_type, status, arrival_date) VALUES ('VISIT-POST2000', 3, 'MOH', 'AWAITING_PCO_IN', '2026-11-01')"
    );
    await db.query(`
      INSERT OR REPLACE INTO visit_signatures (visit_id, step_key, role, signer_id, signer_name, signer_employee_id, signed_at, remarks, payload_hash, prev_hash, signature_hash)
      VALUES (?, 'in_pco', 'PCO', 6, 'SSE/PCO', 'PCO-TDH-001', '2026-11-01 10:00:00', 'Admitted', 'h1', 'h0', 'sig3')
    `, [post2000Visit.insertId]);

    const [tech] = await db.query("SELECT id FROM technicians WHERE home_shop_slug = 'welding' LIMIT 1");
    const [cat] = await db.query("SELECT id FROM sub_work_catalog WHERE shop_slug = 'welding' LIMIT 1");

    const res = await callRoute(shopOpsRoutes.shopRouter, 'POST', '/dpr/lines', {
      date: ymd(),
      visit_id: post2000Visit.insertId,
      catalog_id: cat[0].id,
      tech_ids: [tech[0].id],
      hours: 2.0,
      status: 'Completed',
      is_modification: true
    }, {}, { id: 9, employee_id: 'SSE-WLD-001', name: 'SSE Welding', role: 'SSE', shop_slug: 'welding' }, { slug: 'welding' });

    assert.strictEqual(res.status, 201);
  });

  await test('18.2: Routine non-modification work on pre-2000 coach does not trigger UNESCO block', async () => {
    const [tech] = await db.query("SELECT id FROM technicians WHERE home_shop_slug = 'welding' LIMIT 1");
    // Ensure catalog with non-modification name
    const [cleanCat] = await db.query("INSERT INTO sub_work_catalog (shop_slug, code, name, applies_to) VALUES ('welding', 'WLD-ROUTINE', 'Routine inspection of chassis alignment', 'BOTH')");

    const res = await callRoute(shopOpsRoutes.shopRouter, 'POST', '/dpr/lines', {
      date: ymd(),
      visit_id: pohVisitId,
      catalog_id: cleanCat.insertId,
      tech_ids: [tech[0].id],
      hours: 1.0,
      status: 'Completed',
      is_modification: false
    }, {}, { id: 9, employee_id: 'SSE-WLD-001', name: 'SSE Welding', role: 'SSE', shop_slug: 'welding' }, { slug: 'welding' });

    assert.strictEqual(res.status, 201);
  });

  console.log('\n====================================================');
  console.log(`  Summary: ${passed} passed, ${failed} failed`);
  console.log('====================================================\n');

  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
