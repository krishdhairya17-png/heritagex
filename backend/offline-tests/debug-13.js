process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'heritagex_jwt_secret_key_default';
const assert = require('assert');
const jwt = require('jsonwebtoken');
const db = require('../config/testDb');
const paintShopRoutes = require('../routes/paintShopRoutes');

const user = { id: 12, employee_id: 'SSE-PNT-001', name: 'Sunil', role: 'SSE_PAINT', shop_slug: 'paint-shop' };

function callRoute(router, method, url, body = {}, user2 = user) {
  return new Promise((resolve) => {
    let statusCode = 200, resBody = null, ended = false;
    const res = {
      status(c) { statusCode = c; return res; },
      json(d) { if (!ended) { ended = true; resBody = d; resolve({ status: statusCode, body: resBody }); } return res; },
      send(d) { if (!ended) { ended = true; resBody = d; resolve({ status: statusCode, body: resBody }); } return res; },
    };
    const token = jwt.sign(user2, process.env.JWT_SECRET, { expiresIn: '1h' });
    const req = { method: method.toUpperCase(), url, path: url.split('?')[0], params: {}, query: {}, body, headers: { authorization: `Bearer ${token}` }, user: user2 };
    let idx = 0;
    function next(err) {
      if (err) { if (!ended) { ended = true; resolve({ status: 500, body: { error: err.message } }); } return; }
      if (ended) return;
      const stack = router.stack || [];
      while (idx < stack.length) {
        const layer = stack[idx++];
        if (!layer.route) { if (layer.handle.length === 4) continue; try { layer.handle(req, res, next); } catch (e) { next(e); } return; }
        const route = layer.route;
        const routePath = route.path;
        const routeMethod = Object.keys(route.methods)[0];
        // Match parameterized routes
        const paramPattern = routePath.replace(/:(\w+)/g, '(?<$1>[^/]+)');
        const regex = new RegExp(`^${paramPattern}$`);
        const match = req.path.match(regex);
        if (!match || routeMethod !== method.toLowerCase()) continue;
        if (match.groups) Object.assign(req.params, match.groups);
        const handlers = route.stack.map(s => s.handle);
        let hi = 0;
        function routeNext(err2) { if (err2) { next(err2); return; } if (hi < handlers.length) { try { handlers[hi++](req, res, routeNext); } catch(e) { next(e); } } else { next(); } }
        routeNext();
        return;
      }
      if (!ended) { ended = true; resolve({ status: 404, body: { error: 'Route not matched' } }); }
    }
    next();
  });
}

async function go() {
  // Create a fresh visit
  const [v] = await db.query("INSERT INTO workshop_visits (visit_no, coach_id, visit_type, status, arrival_date) VALUES ('VTEST-C', 1, 'MOH', 'AWAITING_PCO_IN', '2026-11-01')");
  const vid = v.insertId;
  await db.query("INSERT OR REPLACE INTO visit_signatures (visit_id, step_key, role, signer_id, signer_name, signer_employee_id, signed_at, remarks, payload_hash, prev_hash, signature_hash) VALUES (?, 'in_pco', 'PCO', 6, 'PCO', 'PCO-TDH-001', '2026-11-01', 'OK', 'h1', 'h0', 's1')", [vid]);
  
  // Create Proc C job
  const r1 = await callRoute(paintShopRoutes, 'POST', '/jobs', { visit_id: vid, coach_id: 1, procedure_type: 'C' });
  console.log('Create job:', r1.status, JSON.stringify(r1.body));
  const jobId = r1.body.id;

  // Entry check
  const sheet = {};
  for (let i = 0; i < 9; i++) sheet[`item_${i}`] = true;
  const r2 = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/entry-check`, { password: 'heritagex123', sheet });
  console.log('Entry check:', r2.status, JSON.stringify(r2.body));

  // Check stages
  const [stages] = await db.query('SELECT * FROM paint_stage_records WHERE job_id = ? ORDER BY stage_no', [jobId]);
  console.log('Stages count:', stages.length);
  stages.forEach(s => console.log(`  Stage ${s.stage_no}: procedure_id=${s.procedure_id} name=${s.stage_name} status=${s.status}`));

  // Start stage 1
  const r3 = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/stages/1/start`, { override_reason: 'clean' });
  console.log('Start stage 1:', r3.status, JSON.stringify(r3.body));

  // Sign stage 1 WITHOUT solvent swab (should pass for Proc C)
  const r4 = await callRoute(paintShopRoutes, 'POST', `/jobs/${jobId}/stages/1/sign`, { password: 'heritagex123', petroleum_solvent_swab: false });
  console.log('Sign stage 1:', r4.status, JSON.stringify(r4.body));
}

go().catch(e => console.error(e));

