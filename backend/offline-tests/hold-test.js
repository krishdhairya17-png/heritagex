process.env.NODE_ENV='test';
const path = require('path');
const ROOT = path.join(__dirname, '..');
const router = require(path.join(ROOT, 'routes/holdingRoutes.js'));
const db = require(path.join(ROOT, 'config/db'));

const get = async (shop, user) => {
  const r = router.routes.find(x => x.m === 'get' && x.path === '/');
  let o = { status: 200 };
  const res = { status(c) { o.status = c; return res }, json(d) { o.body = d; return res } };
  await r.h({ query: { shop }, user, body: {} }, res);
  return o;
};

(async () => {
  let ok = 0, bad = 0;
  const t = (n, c) => { c ? ok++ : (bad++, console.log('FAIL', n)) };
  const [w] = await db.query("SELECT id FROM employees WHERE employee_id='SSE-CWWS-001'");
  const U = { id: w[0].id, role: 'SSE_CW_WS' };
  let r = await get('carriage-wagon', U);
  t('empty before any visit', r.body.count === 0);
  const [v] = await db.query("INSERT INTO workshop_visits (visit_no,coach_id,visit_type,status,arrival_date,allowance_days,opened_by_id,opened_by_name) VALUES ('VIS-POH-2026-0001',1,'POH','AWAITING_INCOMING_SHEET','2026-11-03',18,1,'RPF')");
  const vid = v.insertId;
  for (const [k, role] of [['in_gate', 'RPF'], ['in_pco', 'PCO']]) {
    await db.query("INSERT INTO visit_signatures (visit_id,step_key,role,signer_id,signer_name,signer_employee_id,signed_at,payload_hash,prev_hash,signature_hash) VALUES (?,?,?,?,?,?,?,?,?,?)", [vid, k, role, 1, 'x', 'E', '2026-11-03T10:00:00Z', 'p', 'g', k]);
  }
  r = await get('carriage-wagon', U);
  t('after PCO signature the shop holds the coach (backfill)', r.body.count === 1 && r.body.coaches[0].category === 'POH' && r.body.coaches[0].assignment.job_status === 'Pending' && r.body.coaches[0].assignment.visit_id === vid);
  r = await get('carriage-wagon', U);
  t('backfill is idempotent', r.body.count === 1);
  console.log(`holding checks: ${ok} passed, ${bad} failed`);
})().catch(e => { console.error(e); process.exit(1) });
