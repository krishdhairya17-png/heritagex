process.env.NODE_ENV = 'test';
const path = require('path');
const ROOT = path.join(__dirname, '..');
const router = require(path.join(ROOT, 'routes/userAdminRoutes.js'));
const db = require(path.join(ROOT, 'config/db'));
const bcrypt = require('bcryptjs');

const findHandler = (router, m, p) => {
  if (router.routes) return router.routes.find(x => x.m === m && x.path === p)?.h;
  for (const layer of (router.stack || [])) {
    if (layer.route && layer.route.path === p && layer.route.methods[m.toLowerCase()]) {
      const h = layer.route.stack.map(s => s.handle);
      return h[h.length - 1];
    }
  }
  return null;
};

const call = async (m, path, body = {}, params = {}, user = { id: 999, role: 'IC_TDH' }) => {
  const h = findHandler(router, m, path);
  if (!h) throw new Error('Handler not found for ' + m + ' ' + path);
  let out = { status: 200 };
  const res = { status(c) { out.status = c; return res; }, json(d) { out.body = d; return res; } };
  await h({ body, params, query: params.query || {}, user }, res);
  return out;
};

(async () => {
  let ok = 0, bad = 0;
  const t = (n, c) => { c ? ok++ : (bad++, console.log('FAIL', n)); };
  const [ic] = await db.query("SELECT id FROM employees WHERE employee_id='IC-TDH-001'");
  const icId = ic[0].id;
  const U = { id: icId, role: 'IC_TDH' };

  let r = await call('post', '/', { name: 'Ravi Sharma', position: 'SSE', shop_slug: 'painting', email: 'ravi@dhr.in', phone: '9876543210' }, {}, U);
  if (r.status !== 201) console.log(JSON.stringify(r));
  t('create SSE painting 201', r.status === 201);
  const cr = r.body.credentials;
  t('temp password returned, 10 chars', cr && cr.temp_password.length === 10 && /^SSE-PAIN-001$/.test(cr.login_id));

  const [e] = await db.query("SELECT * FROM employees WHERE employee_id=?", [cr.login_id]);
  const pwdValid = await bcrypt.compare(cr.temp_password, e[0].password);
  t('row saved with shop+role', e[0].shop_slug === 'painting' && e[0].role === 'SSE' && e[0].section === 'Painting Shop' && pwdValid && e[0].is_active == 1);

  r = await call('post', '/', { name: 'Second Person', position: 'SSE', shop_slug: 'painting' }, {}, U);
  t('second SSE for shop needs confirmation (409)', r.status === 409 && r.body.code === 'SHOP_HAS_SSE');

  r = await call('post', '/', { name: 'Second Person', position: 'SSE', shop_slug: 'painting', allow_additional: true }, {}, U);
  t('confirmed second SSE ok + no-email warning', r.status === 201 && r.body.warnings.length === 1);

  r = await call('post', '/', { name: 'Kiran Rai', position: 'SSE', shop_slug: 'carriage-wagon', email: 'k@dhr.in', allow_additional: true }, {}, U);
  const [k] = await db.query("SELECT role FROM employees WHERE employee_id=?", [r.body.credentials.login_id]);
  t('carriage-wagon SSE gets SSE_CW_WS', k[0].role === 'SSE_CW_WS');

  r = await call('post', '/', { name: 'Shed Man', position: 'SSE', shop_slug: 'cw-tdh-shed', email: 's@dhr.in', allow_additional: true }, {}, U);
  const [sh] = await db.query("SELECT role FROM employees WHERE employee_id=?", [r.body.credentials.login_id]);
  t('shed SSE gets SSE_CW_SHED', sh[0].role === 'SSE_CW_SHED');

  r = await call('post', '/', { name: 'Pco Person', position: 'PCO', email: 'p@dhr.in', allow_additional: true }, {}, U);
  t('PCO forced to pco shop', r.status === 201 && r.body.user.shop_slug === 'pco' && r.body.user.role === 'PCO');

  r = await call('post', '/', { name: 'X', position: 'SSE', shop_slug: 'painting' }, {}, U);
  t('short name rejected', r.status === 400);

  r = await call('post', '/', { name: 'Admin Try', position: 'ADMIN', shop_slug: 'painting' }, {}, U);
  t('cannot create ADMIN', r.status === 400);

  r = await call('post', '/', { name: 'Bad Shop', position: 'SSE', shop_slug: 'pco' }, {}, U);
  t('SSE cannot be assigned to pco shop', r.status === 400);

  r = await call('post', '/', { name: 'Dup Id', position: 'SSE', shop_slug: 'trimming', employee_id: cr.login_id }, {}, U);
  t('duplicate employee id 409', r.status === 409);

  r = await call('post', '/', { name: 'Dup Mail', position: 'SSE', shop_slug: 'trimming', email: 'ravi@dhr.in' }, {}, U);
  t('duplicate email 409', r.status === 409);

  const id = e[0].id;
  r = await call('patch', '/:id', { shop_slug: 'trimming', is_active: true }, { id }, U);
  t('reassign shop', r.status === 200 && r.body.shop_slug === 'trimming' && r.body.section === undefined);

  r = await call('patch', '/:id', { is_active: false }, { id }, U);
  t('deactivate', r.status === 200 && r.body.is_active === false);

  r = await call('post', '/:id/reset-password', {}, { id }, U);
  t('reset password', r.status === 200 && r.body.credentials.temp_password.length === 10);

  const [adm] = await db.query("SELECT id FROM employees WHERE employee_id='DME-001'");
  r = await call('patch', '/:id', { name: 'Hacked Name' }, { id: adm[0].id }, U);
  t('DME account protected', r.status === 403);

  console.log(`user-admin checks: ${ok} passed, ${bad} failed`);
})().catch(e => { console.error(e); process.exit(1); });
