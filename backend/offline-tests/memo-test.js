process.env.NODE_ENV='test';
const path = require('path');
const ROOT = path.join(__dirname, '..');
const router = require(path.join(ROOT, 'routes/officeMemoRoutes.js'));
const db = require(path.join(ROOT, 'config/db'));

const call = async (m, path, body, params, user, query = {}) => {
  const r = router.routes.find(x => x.m === m && x.path === path);
  let o = { status: 200 };
  const res = { status(c) { o.status = c; return res }, json(d) { o.body = d; return res } };
  await r.h({ body, params, query, user }, res);
  return o;
};

(async () => {
  let ok = 0, bad = 0;
  const t = (n, c) => { c ? ok++ : (bad++, console.log('FAIL', n)) };
  const [ms] = await db.query("SELECT id FROM employees WHERE employee_id='SSE-MS-001'");
  const [wl] = await db.query("SELECT id FROM employees WHERE employee_id='SSE-WLD-001'");
  const [pc] = await db.query("SELECT id FROM employees WHERE employee_id='PCO-TDH-001'");
  const sender = { id: ms[0].id, role: 'SSE', name: 'MS' };
  const recv = { id: wl[0].id, role: 'SSE', name: 'WLD' };
  const other = { id: pc[0].id, role: 'PCO', name: 'PCO' };
  const c = await call('post', '/', { to: ['welding'], subject: 'Jig', body: 'Please make a jig' }, {}, sender);
  t('create', c.status === 201);
  const id = c.body.id;
  let g = await call('get', '/:id', {}, { id }, recv);
  t('recipient can open memo by id', g.status === 200 && g.body.subject === 'Jig' && g.body.recipients[0].shop_id === 'welding');
  g = await call('get', '/:id', {}, { id }, sender);
  t('sender can open', g.status === 200);
  g = await call('get', '/:id', {}, { id }, other);
  t('unrelated shop gets 403', g.status === 403);
  g = await call('get', '/:id', {}, { id: 9999 }, recv);
  t('missing memo 404', g.status === 404);
  g = await call('get', '/', {}, {}, recv, { shop: 'welding' });
  t('recipient list contains it', g.body.some(m => m.id === id));
  console.log(`memo checks: ${ok} passed, ${bad} failed`);
})().catch(e => { console.error(e); process.exit(1) });
