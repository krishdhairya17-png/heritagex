process.env.NODE_ENV = 'test';
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { isOperationsEnabled, isSectionAllowed, getAllowedSections, canRoleHoldSignature } = require('../config/sections');
const { requireSection } = require('../middleware/sectionMiddleware');

// Helper to simulate express request/response
function mockReqRes({ method = 'GET', url = '/', body = {}, query = {}, params = {}, user = null } = {}) {
  const req = { method, url, body, query, params, user, headers: {} };
  let statusCode = 200;
  let headersSent = {};
  let responseData = null;
  let ended = false;

  const res = {
    status(code) {
      statusCode = code;
      return res;
    },
    set(key, val) {
      headersSent[key.toLowerCase()] = val;
      return res;
    },
    setHeader(key, val) {
      headersSent[key.toLowerCase()] = val;
      return res;
    },
    json(data) {
      responseData = data;
      ended = true;
      return res;
    },
    send(data) {
      responseData = data;
      ended = true;
      return res;
    },
    pipe(stream) {
      responseData = '[streamed]';
      ended = true;
      return res;
    },
    get statusCode() { return statusCode; },
    get body() { return responseData; },
    get headers() { return headersSent; },
    get ended() { return ended; }
  };

  return { req, res };
}

async function runPromptV5Suite() {
  console.log('====================================================');
  console.log('    🚂 Prompt v5 Comprehensive Backend Test Suite   ');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;
  function test(name, fn) {
    try {
      fn();
      console.log(`  ✅ PASS: ${name}`);
      passed++;
    } catch (err) {
      console.log(`  ❌ FAIL: ${name}`);
      console.log(`     Error: ${err.message}`);
      failed++;
    }
  }

  async function testAsync(name, fn) {
    try {
      await fn();
      console.log(`  ✅ PASS: ${name}`);
      passed++;
    } catch (err) {
      console.log(`  ❌ FAIL: ${name}`);
      console.log(`     Error: ${err.message}`);
      failed++;
    }
  }

  // --- PART A: SECTIONS & ACCESS CONTROL ---
  console.log('\n--- Section Access Control Tests ---');

  test('A1: Master, DME, AME, IC_TDH, DIRECTOR are allowed both sections when enabled', () => {
    process.env.OPERATIONS_ENABLED = 'true';
    assert.deepStrictEqual(getAllowedSections('MASTER'), ['operations', 'workshop']);
    assert.deepStrictEqual(getAllowedSections('DIRECTOR'), ['operations', 'workshop']);
    assert.strictEqual(isSectionAllowed('MASTER', 'operations'), true);
    assert.strictEqual(isSectionAllowed('MASTER', 'workshop'), true);
    assert.strictEqual(isSectionAllowed('ADMIN', 'operations'), true);
    assert.strictEqual(isSectionAllowed('DME', 'operations'), true);
    assert.strictEqual(isSectionAllowed('AME', 'operations'), true);
    assert.strictEqual(isSectionAllowed('IC_TDH', 'operations'), true);
    assert.strictEqual(isSectionAllowed('DIRECTOR', 'operations'), true);
    delete process.env.OPERATIONS_ENABLED;
  });

  test('A2: SSEs, PCO, RPF are restricted to workshop only', () => {
    process.env.OPERATIONS_ENABLED = 'true';
    assert.strictEqual(isSectionAllowed('SSE', 'workshop'), true);
    assert.strictEqual(isSectionAllowed('SSE', 'operations'), false);
    assert.strictEqual(isSectionAllowed('SSE_MACHINE', 'operations'), false);
    assert.strictEqual(isSectionAllowed('SSE_CW_WS', 'operations'), false);
    assert.strictEqual(isSectionAllowed('PCO', 'operations'), false);
    assert.strictEqual(isSectionAllowed('RPF', 'operations'), false);
    delete process.env.OPERATIONS_ENABLED;
  });

  test('A3: requireSection middleware blocks SSE from operations with 403 when operations enabled', () => {
    process.env.OPERATIONS_ENABLED = 'true';
    const mw = requireSection('operations');
    const { req, res } = mockReqRes({ user: { id: 1, role: 'SSE' } });
    let nextCalled = false;
    mw(req, res, () => { nextCalled = true; });
    assert.strictEqual(nextCalled, false);
    assert.strictEqual(res.statusCode, 403);
    assert.ok(/access denied/i.test(res.body.error));
    delete process.env.OPERATIONS_ENABLED;
  });

  test('A4: requireSection middleware permits Master to operations when explicitly enabled', () => {
    process.env.OPERATIONS_ENABLED = 'true';
    const mw = requireSection('operations');
    const { req, res } = mockReqRes({ user: { id: 1, role: 'MASTER' } });
    let nextCalled = false;
    mw(req, res, () => { nextCalled = true; });
    assert.strictEqual(nextCalled, true);
    delete process.env.OPERATIONS_ENABLED;
  });

  test('A5: When OPERATIONS_ENABLED is false (locked under progress), requireSection returns 404 even for Master', () => {
    const mw = requireSection('operations');
    const { req, res } = mockReqRes({ user: { id: 1, role: 'MASTER' } });
    let nextCalled = false;
    mw(req, res, () => { nextCalled = true; });
    assert.strictEqual(nextCalled, false);
    assert.strictEqual(res.statusCode, 404);
    assert.ok(/not available/i.test(res.body.error));
  });

  // --- PART B: SIGNATURE ROLES & USER PROVISIONING ---
  console.log('\n--- Signature Roles & Director Tests ---');

  test('B1: Role signature permissions: SSE, PCO, IC/TDH, Director allowed; RPF denied', () => {
    assert.strictEqual(canRoleHoldSignature('SSE'), true);
    assert.strictEqual(canRoleHoldSignature('SSE_MACHINE'), true);
    assert.strictEqual(canRoleHoldSignature('PCO'), true);
    assert.strictEqual(canRoleHoldSignature('IC_TDH'), true);
    assert.strictEqual(canRoleHoldSignature('DIRECTOR'), true);
    assert.strictEqual(canRoleHoldSignature('RPF'), false);
    assert.strictEqual(canRoleHoldSignature('JE'), false);
  });

  // Test confidential Director: removed from user registration & seeded directly
  await testAsync('B2: User Management: DIRECTOR position cannot be registered via User Management (400)', async () => {
    const userAdminRoutes = require('../routes/userAdminRoutes');
    const postRoute = userAdminRoutes.stack.find((layer) => layer.route && layer.route.path === '/' && layer.route.methods.post);
    assert.ok(postRoute, 'POST / handler exists in userAdminRoutes');

    const { req, res } = mockReqRes({
      method: 'POST',
      body: { name: 'Director Test', position: 'DIRECTOR', email: 'dir.test@dhr.in' },
      user: { id: 1, employee_id: 'ADMIN-001', role: 'ADMIN' },
    });

    await postRoute.route.stack[0].handle(req, res);
    assert.strictEqual(res.statusCode, 400);
    assert.ok(/position must be one of/i.test(res.body.error));
  });

  await testAsync('B3: Seeded confidential Director account DHR-Director exists and is privileged', async () => {
    const [rows] = await db.query("SELECT * FROM employees WHERE employee_id = 'DHR-Director'");
    assert.ok(rows.length > 0, 'DHR-Director exists in database');
    assert.strictEqual(rows[0].name, 'Rishav Chaudhary');
    assert.strictEqual(rows[0].role, 'DIRECTOR');
  });

  // --- PART B: SIGNATURE UPLOAD & PREFERENCES ---
  console.log('\n--- Signature Upload & Storage Tests ---');

  // Seed an SSE user with known password
  const testPw = 'TestPass123!';
  const testPwHash = await bcrypt.hash(testPw, 10);
  await db.query(`INSERT OR REPLACE INTO employees (id, employee_id, name, email, password, role, section, shop_slug, designation, active_section)
    VALUES (55, 'SSE-SIG-01', 'Signature Tester', 'sig@dhr.in', ?, 'SSE', 'Machine Shop', 'machine-shop', 'Senior Section Engineer', 'workshop')`, [testPwHash]);

  // Seed an RPF user
  await db.query(`INSERT OR REPLACE INTO employees (id, employee_id, name, email, password, role, section, shop_slug, designation)
    VALUES (56, 'RPF-SIG-01', 'RPF Gate Guard', 'rpf-guard@dhr.in', ?, 'RPF', 'RPF Gate', 'rpf', 'Gate Duty')`, [testPwHash]);

  await testAsync('B4: Active Section preferences GET & PUT', async () => {
    const accountRoutes = require('../routes/accountRoutes');
    const getPref = accountRoutes.stack.find((l) => l.route && l.route.path === '/preferences' && l.route.methods.get);
    const putPref = accountRoutes.stack.find((l) => l.route && l.route.path === '/preferences' && l.route.methods.put);

    const { req: gReq, res: gRes } = mockReqRes({ user: { id: 55, employee_id: 'SSE-SIG-01', role: 'SSE' } });
    await getPref.route.stack[0].handle(gReq, gRes);
    assert.strictEqual(gRes.statusCode, 200);
    assert.strictEqual(gRes.body.active_section, 'workshop');

    // SSE cannot switch to operations (403)
    const { req: pReq1, res: pRes1 } = mockReqRes({
      method: 'PUT',
      body: { active_section: 'operations' },
      user: { id: 55, employee_id: 'SSE-SIG-01', role: 'SSE' }
    });
    await putPref.route.stack[0].handle(pReq1, pRes1);
    assert.strictEqual(pRes1.statusCode, 403);

    // Workshop switch is allowed
    const { req: pReq2, res: pRes2 } = mockReqRes({
      method: 'PUT',
      body: { active_section: 'workshop' },
      user: { id: 55, employee_id: 'SSE-SIG-01', role: 'SSE' }
    });
    await putPref.route.stack[0].handle(pReq2, pRes2);
    assert.strictEqual(pRes2.statusCode, 200);
    assert.strictEqual(pRes2.body.active_section, 'workshop');
  });

  await testAsync('B5: RPF gets 403 on signature endpoint', async () => {
    const accountRoutes = require('../routes/accountRoutes');
    const getSig = accountRoutes.stack.find((l) => l.route && l.route.path === '/signature' && l.route.methods.get);

    const { req, res } = mockReqRes({ user: { id: 56, employee_id: 'RPF-SIG-01', role: 'RPF' } });
    // Call role check middleware on route
    let allowed = false;
    for (const layer of getSig.route.stack) {
      await layer.handle(req, res, () => { allowed = true; });
      if (res.ended) break;
    }
    assert.strictEqual(res.statusCode, 403);
    assert.ok(/not authorized/i.test(res.body.error));
  });

  // Create a synthetic signature buffer
  const sharp = require('sharp');
  const sampleSvg = `<svg width="800" height="300" xmlns="http://www.w3.org/2000/svg">
    <rect width="800" height="300" fill="#FFFFFF"/>
    <path d="M 100 180 Q 200 40 300 160 T 500 140 Q 600 220 700 120" stroke="#000000" stroke-width="5" fill="none"/>
  </svg>`;
  const sampleSignatureBuf = await sharp(Buffer.from(sampleSvg)).jpeg().toBuffer();

  await testAsync('B6: Signature preview processes ink without saving', async () => {
    const accountRoutes = require('../routes/accountRoutes');
    const previewRoute = accountRoutes.stack.find((l) => l.route && l.route.path === '/signature/preview' && l.route.methods.post);

    const { req, res } = mockReqRes({
      method: 'POST',
      body: { inkColor: '#1b2a4a' },
      user: { id: 55, employee_id: 'SSE-SIG-01', role: 'SSE' }
    });
    req.file = { buffer: sampleSignatureBuf };

    // Run handlers in route stack
    for (const layer of previewRoute.route.stack) {
      await layer.handle(req, res, () => {});
      if (res.ended) break;
    }

    assert.strictEqual(res.statusCode, 200);
    assert.ok(res.body.previewBase64.startsWith('data:image/png;base64,'));
    assert.strictEqual(res.body.height, 240);
  });

  await testAsync('B7: Signature saving requires password re-entry', async () => {
    const accountRoutes = require('../routes/accountRoutes');
    const saveRoute = accountRoutes.stack.find((l) => l.route && l.route.path === '/signature' && l.route.methods.post);

    // Wrong password
    const { req: r1, res: s1 } = mockReqRes({
      method: 'POST',
      body: { password: 'WrongPassword' },
      user: { id: 55, employee_id: 'SSE-SIG-01', role: 'SSE' }
    });
    r1.file = { buffer: sampleSignatureBuf };
    for (const layer of saveRoute.route.stack) {
      await layer.handle(r1, s1, () => {});
      if (s1.ended) break;
    }
    assert.strictEqual(s1.statusCode, 401);
    assert.ok(/incorrect password/i.test(s1.body.error));

    // Correct password
    const { req: r2, res: s2 } = mockReqRes({
      method: 'POST',
      body: { password: testPw, inkColor: '#1b2a4a' },
      user: { id: 55, employee_id: 'SSE-SIG-01', role: 'SSE' }
    });
    r2.file = { buffer: sampleSignatureBuf };
    for (const layer of saveRoute.route.stack) {
      await layer.handle(r2, s2, () => {});
      if (s2.ended) break;
    }
    if (s2.statusCode !== 201) console.log('B7 Save Error:', s2.body);
    assert.strictEqual(s2.statusCode, 201);
    assert.strictEqual(s2.body.signature.version, 1);
    assert.strictEqual(s2.body.signature.status, 'Active');
  });

  // --- PART C: MEMO SIGNING LIFECYCLE ---
  console.log('\n--- Memo Electronic Signing Lifecycle Tests ---');

  const memoRoutes = require('../routes/officeMemoRoutes');
  let createdMemoId = null;

  await testAsync('C1: SSE creates memo', async () => {
    const postMemo = memoRoutes.stack.find((l) => l.route && l.route.path === '/' && l.route.methods.post);
    const { req, res } = mockReqRes({
      method: 'POST',
      body: {
        fromShopId: 'machine-shop',
        fromName: 'Signature Tester',
        fromDesignation: 'SSE / Machine Shop',
        to: ['carriage-wagon'],
        subject: 'Bogie Overhaul Coordination',
        body: 'Please coordinate on the wheel turning schedule for coach 26.',
        priority: 'Normal'
      },
      user: { id: 55, employee_id: 'SSE-SIG-01', name: 'Signature Tester', role: 'SSE', shop_slug: 'machine-shop' }
    });

    await postMemo.route.stack[0].handle(req, res);
    assert.strictEqual(res.statusCode, 201);
    assert.ok(res.body.id);
    createdMemoId = res.body.id;
  });

  await testAsync('C2: Sender SSE signs memo with password', async () => {
    const signRoute = memoRoutes.stack.find((l) => l.route && l.route.path === '/:id/sign' && l.route.methods.post);
    const { req, res } = mockReqRes({
      method: 'POST',
      params: { id: createdMemoId },
      body: { password: testPw },
      user: { id: 55, employee_id: 'SSE-SIG-01', name: 'Signature Tester', role: 'SSE', shop_slug: 'machine-shop' }
    });

    await signRoute.route.stack[0].handle(req, res);
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.body.signatures.length, 1);
    const sig = res.body.signatures[0];
    assert.strictEqual(sig.employee_id, 'SSE-SIG-01');
    assert.strictEqual(sig.role, 'SSE');
    assert.strictEqual(sig.has_image, true);
    assert.ok(sig.signature_url.includes(`/signatures/${sig.id}`));
  });

  // Seed IC/TDH user
  const icPwHash = await bcrypt.hash('IcPass123!', 10);
  await db.query(`INSERT OR REPLACE INTO employees (id, employee_id, name, email, password, role, section, shop_slug, designation)
    VALUES (60, 'IC-TDH-001', 'Incharge TDH', 'ic@dhr.in', ?, 'IC_TDH', 'Administration', 'administration', 'In-Charge, Tindharia Workshop')`, [icPwHash]);

  await testAsync('C3: IC/TDH approves & countersigns memo', async () => {
    const signRoute = memoRoutes.stack.find((l) => l.route && l.route.path === '/:id/sign' && l.route.methods.post);
    const { req, res } = mockReqRes({
      method: 'POST',
      params: { id: createdMemoId },
      body: { password: 'IcPass123!' },
      user: { id: 60, employee_id: 'IC-TDH-001', name: 'Incharge TDH', role: 'IC_TDH', shop_slug: 'administration' }
    });

    await signRoute.route.stack[0].handle(req, res);
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.body.signatures.length, 2);
    const icSig = res.body.signatures[1];
    assert.strictEqual(icSig.employee_id, 'IC-TDH-001');
    assert.strictEqual(icSig.role, 'IC_TDH');
    // IC had no signature uploaded yet -> has_image is false, typed digital line preserved
    assert.strictEqual(icSig.has_image, false);
  });

  await testAsync('C4: Editing signed memo removes existing signatures', async () => {
    const editRoute = memoRoutes.stack.find((l) => l.route && l.route.path === '/:id' && l.route.methods.patch);
    const { req, res } = mockReqRes({
      method: 'PATCH',
      params: { id: createdMemoId },
      body: { body: 'Updated message: Please expedite the wheel turning schedule.' },
      user: { id: 55, employee_id: 'SSE-SIG-01', role: 'SSE', shop_slug: 'machine-shop' }
    });

    await editRoute.route.stack[0].handle(req, res);
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.body.signatures.length, 0, 'All signatures must be invalidated after memo edit');
  });

  console.log(`\n====================================================`);
  console.log(`  Summary: ${passed} passed, ${failed} failed`);
  console.log(`====================================================\n`);

  if (failed > 0) process.exit(1);
}

runPromptV5Suite().catch((err) => {
  console.error('Test suite error:', err);
  process.exit(1);
});
