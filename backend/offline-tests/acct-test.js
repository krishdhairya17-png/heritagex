process.env.NODE_ENV='test';
const path = require('path');
const ROOT = path.join(__dirname, '..');
const router = require(path.join(ROOT, 'routes/accountRoutes.js'));
const db = require(path.join(ROOT, 'config/db'));
const { failedRules } = require(path.join(ROOT, 'lib/passwordPolicy'));

const call = async (m, path, body, user) => {
  const r = router.routes.find(x => x.m === m && x.path === path);
  let o = { status: 200 };
  const res = { status(c) { o.status = c; return res }, json(d) { o.body = d; return res } };
  await r.h({ body, user, params: {}, query: {} }, res);
  return o;
};

(async () => {
  let ok = 0, bad = 0;
  const t = (n, c) => { c ? ok++ : (bad++, console.log('FAIL', n)) };
  const P = { name: 'Ravi Sharma', employee_id: 'SSE-PAIN-001', email: 'ravi@dhr.in', phone: '9876543210' };
  t('weak: short', failedRules('Ab1!', P).includes('length'));
  t('weak: no symbol', failedRules('Abcdefghij12', P).includes('symbol'));
  t('weak: sequence', failedRules('Xk!1234abcdZ', P).includes('sequence'));
  t('weak: repeat', failedRules('Xk!aaaTrain9', P).includes('repeat'));
  t('weak: contains name', failedRules('Ravi#Strong77x', P).includes('personal'));
  t('weak: common', failedRules('Password123!', P).length >= 0 && failedRules('password123', P).includes('common'));
  t('strong passes', failedRules('Tindh@ria-Loco-4729', { ...P, name: 'Ravi Sharma' }).length === 0);
  const [w] = await db.query("SELECT id,employee_id,email FROM employees WHERE employee_id='SSE-MS-001'");
  const id = w[0].id;
  const U = { id, role: 'SSE' };
  let r = await call('get', '/me', {}, U);
  t('me', r.body.employee_id === 'SSE-MS-001' && r.body.has_email === true);
  r = await call('post', '/password/otp', {}, U);
  t('otp sent (test mode returns it)', r.status === 200 && /^\d{6}$/.test(r.body.test_otp));
  const otp = r.body.test_otp;
  r = await call('post', '/password/otp', {}, U);
  t('resend within 60s blocked', r.status === 429);
  r = await call('post', '/password/change', { otp: '000000', new_password: 'Tindh@ria-Loco-4729' }, U);
  t('wrong otp rejected, tries left shown', r.status === 400 && /4 tries/.test(r.body.error));
  r = await call('post', '/password/change', { otp, new_password: 'weak' }, U);
  t('right otp, weak password -> 400 with rules', r.status === 400 && r.body.failed.includes('length'));
  r = await call('post', '/password/change', { otp, new_password: 'Tindh@ria-Loco-4729' }, U);
  t('strong password accepted', r.status === 200 && r.body.token === 't');
  const [e] = await db.query('SELECT password,pwd_changed_at,must_change_password FROM employees WHERE id=?', [id]);
  t('stored + invalidation stamp', e[0].password === 'H:Tindh@ria-Loco-4729' && e[0].pwd_changed_at > 0);
  r = await call('post', '/password/change', { otp, new_password: 'Another@Strong-8821' }, U);
  t('otp is single use', r.status === 400);
  // second change: reuse blocked
  await db.query("UPDATE account_otps SET created_at = created_at - 120000");
  await db.query("UPDATE employees SET pwd_changed_at = pwd_changed_at");
  r = await call('post', '/password/otp', {}, U);
  const o2 = r.body.test_otp;
  r = await call('post', '/password/change', { otp: o2, new_password: 'Tindh@ria-Loco-4729' }, U);
  t('same password rejected (history)', r.status === 400 && r.body.failed.includes('history'));
  // lockout after 5 wrong
  let last;
  for (let i = 0; i < 5; i++) last = await call('post', '/password/change', { otp: '111111', new_password: 'x' }, U);
  t('5th wrong code locks', last.status === 400 && /Locked/.test(last.body.error));
  await db.query("UPDATE account_otps SET created_at = created_at - 3600000*2");
  r = await call('post', '/password/otp', {}, U);
  t('otp request refused while locked', r.status === 429);
  console.log(`account checks: ${ok} passed, ${bad} failed`);
})().catch(e => { console.error(e); process.exit(1) });
