process.env.NODE_ENV = 'test';
const path = require('path');
const ROOT = path.join(__dirname, '..');
const ops = require(path.join(ROOT, 'routes/shopOpsRoutes.js'));
const db = require(path.join(ROOT, 'config/db'));
const find = (router, m, path) => router.routes.find(x => x.m === m && x.path === path);
const call = async (router, m, path, { slug, user, body = {}, query = {}, params = {} }) => { const r = find(router, m, path); if (!r) throw new Error('no route ' + m + ' ' + path); let o = { status: 200 }; const res = { status(c) { o.status = c; return res }, json(d) { o.body = d; return res } }; await r.h({ params: { slug, ...params }, user, body, query }, res); return o; };
const S = (m, p, a) => call(ops.shopRouter, m, p, a); const G = (m, p, a) => call(ops.globalRouter, m, p, a);
(async () => {
    let ok = 0, bad = 0; const t = (n, c, extra) => { c ? ok++ : (bad++, console.log('FAIL', n, extra ? JSON.stringify(extra) : '')) };
    const today = new Date().toISOString().slice(0, 10);
    // users: machine-shop SSE (seed), wheel-shop SSE (insert), PCO (seed)
    const [ms] = await db.query("SELECT id,employee_id,name FROM employees WHERE employee_id='SSE-MS-001'"); await db.query("UPDATE employees SET shop_slug='machine-shop', password='H:Secret#1' WHERE id=?", [ms[0].id]);
    const [w] = await db.query("INSERT INTO employees (employee_id,name,email,password,role,section,shop_slug) VALUES ('SSE-WHL-9','Wheel SSE','w@x.in','H:Secret#1','SSE','Wheel Shop','wheel-shop')");
    const [pc] = await db.query("SELECT id,employee_id,name FROM employees WHERE employee_id='PCO-TDH-001'");
    const MS = { id: ms[0].id, role: 'SSE', name: ms[0].name, employee_id: 'SSE-MS-001' }, WH = { id: w.insertId, role: 'SSE', name: 'Wheel SSE', employee_id: 'SSE-WHL-9' }, PCO = { id: pc[0].id, role: 'PCO', name: 'PCO', employee_id: 'PCO-TDH-001' };
    // a POH coach in the workshop (PCO has signed)
    const [vi] = await db.query("INSERT INTO workshop_visits (visit_no,coach_id,visit_type,status,arrival_date,allowance_days,opened_by_id,opened_by_name) VALUES ('VIS-2026-0001',1,'POH','AWAITING_INCOMING_SHEET','" + today + "',18,1,'RPF')");
    await db.query("INSERT INTO visit_signatures (visit_id,step_key,role,signer_id,signer_name,signer_employee_id,signed_at,payload_hash,prev_hash,signature_hash) VALUES (?,?,?,?,?,?,?,?,?,?)", [vi.insertId, 'in_pco', 'PCO', 1, 'x', 'E', '2026-11-03T10:00:00Z', 'p', 'g', 'h']);
    const vid = vi.insertId;
    // catalog
    let r = await S('get', '/catalog', { slug: 'wheel-shop', user: WH, query: { type: 'POH' } }); const cat = r.body;
    t('POH catalog excludes MOH-only item', cat.length > 5 && !cat.some(c => /open only if defective/.test(c.name)) && cat.some(c => /dismount, protect/.test(c.name)));
    r = await S('get', '/catalog', { slug: 'wheel-shop', user: WH, query: { type: 'MOH' } }); t('MOH catalog has the MOH roller-bearing item, not the POH one', r.body.some(c => /open only if defective/.test(c.name)) && !r.body.some(c => /dismount, protect/.test(c.name)));
    const pressing = cat.find(c => /Press wheel off/.test(c.name)); const mohOnly = (await S('get', '/catalog', { slug: 'wheel-shop', user: WH, query: { type: 'MOH' } })).body.find(c => /open only if defective/.test(c.name));
    // technicians
    r = await S('post', '/technicians', { slug: 'wheel-shop', user: WH, body: { name: 'Mohan Lal', trade: 'Fitter', phone: '9000000011' } }); t('register technician with lifetime ID', r.status === 201 && /^TDH-WHE-0001$/.test(r.body.tech_code), r.body); const tid = r.body.id;
    r = await S('post', '/technicians', { slug: 'wheel-shop', user: MS, body: { name: 'X', trade: 'Fitter' } }); t('other shop SSE cannot register in this shop', r.status === 403);
    // DPR
    const line = (o = {}) => S('post', '/dpr/lines', { slug: 'wheel-shop', user: WH, body: { date: today, visit_id: vid, catalog_id: pressing.id, tech_ids: [tid], hours: 4, status: 'Completed', ...o } });
    r = await line(); t('technician not marked Present is refused', r.status === 400 && /not marked Present/.test(r.body.error), r.body);
    r = await S('put', '/dpr/attendance', { slug: 'wheel-shop', user: WH, body: { date: today, entries: [{ tech_id: tid, status: 'Present' }] } }); t('attendance saved', r.status === 200);
    r = await line({ catalog_id: mohOnly.id }); t('MOH-only work refused on a POH coach', r.status === 400 && /MOH-only/.test(r.body.error), r.body);
    r = await line({ date: '2999-01-01' }); t('future date refused', r.status === 400);
    r = await line({ date: '2020-01-01' }); t('old back-dating refused', r.status === 400);
    r = await line({ hours: 13 }); t('more than 12 h refused', r.status === 400);
    r = await line({ status: 'Held up' }); t('held up needs a reason', r.status === 400);
    r = await line(); t('work recorded', r.status === 201 && r.body.created === 1, r.body);
    r = await line({ hours: 9 }); t('same technician cannot exceed the daily hour cap', r.status === 400 && /exceed/.test(r.body.error), r.body);
    r = await S('get', '/dpr', { slug: 'wheel-shop', user: WH, query: { date: today } }); t('day view: lines, present count, coaches', r.body.lines.length === 1 && r.body.workforce_present === 1 && r.body.coaches.some(c => c.id === vid) && r.body.lines[0].tech_code === 'TDH-WHE-0001');
    // work log / passport
    r = await G('get', '/work-log/:coachId', { user: PCO, params: { coachId: 1 } }); const wl = r.body.visits[0]; t('passport work log gets the entry automatically', wl.visit_type === 'POH' && wl.shops[0].shop_name === 'Wheel & Bogie Shop' && wl.shops[0].days[0].entries[0].tech_code === 'TDH-WHE-0001' && wl.shops[0].days[0].sse === 'Wheel SSE');
    // submit
    r = await S('post', '/dpr/submit', { slug: 'wheel-shop', user: WH, body: { date: today, password: 'wrong' } }); t('wrong password does not submit', r.status === 401);
    r = await S('post', '/dpr/submit', { slug: 'wheel-shop', user: WH, body: { date: today, password: 'Secret#1' } }); t('submit with password', r.status === 200 && r.body.workforce_present === 1, r.body);
    r = await line({ hours: 1 }); t('submitted day is locked', r.status === 409);
    r = await S('post', '/dpr/reopen', { slug: 'wheel-shop', user: WH, body: { date: today, reason: 'wrong hours' } }); t('reopen with reason', r.status === 200);
    const ln = (await S('get', '/dpr', { slug: 'wheel-shop', user: WH, query: { date: today } })).body.lines[0];
    r = await S('delete', '/dpr/lines/:id', { slug: 'wheel-shop', user: WH, params: { id: ln.id } }); t('withdraw keeps the record', r.status === 200);
    r = await G('get', '/work-log/:coachId', { user: PCO, params: { coachId: 1 } }); t('withdrawn line stays visible, hours exclude it', r.body.visits[0].shops[0].days[0].entries[0].withdrawn === true && r.body.visits[0].shops[0].hours === 0);
    // loans
    r = await S('post', '/loans', { slug: 'wheel-shop', user: WH, body: { tech_id: tid, to_shop: 'machine-shop', from_date: today, reason: 'lathe work' } }); t('send technician to Machine Shop', r.status === 201); const lid = r.body.id;
    r = await S('post', '/loans/:id/decision', { slug: 'wheel-shop', user: WH, params: { id: lid }, body: { accept: true } }); t('sender cannot accept own request', r.status === 404);
    r = await S('post', '/loans/:id/decision', { slug: 'machine-shop', user: MS, params: { id: lid }, body: { accept: true } }); t('destination SSE imports him', r.status === 200);
    t('technician now in Machine Shop list, with loan mark', (await S('get', '/technicians', { slug: 'machine-shop', user: MS, query: { date: today } })).body.technicians.some(x => x.id === tid && x.on_loan_from === 'wheel-shop'));
    t('and gone from the home shop list for those dates', !(await S('get', '/technicians', { slug: 'wheel-shop', user: WH, query: { date: today } })).body.technicians.some(x => x.id === tid));
    r = await S('put', '/dpr/attendance', { slug: 'machine-shop', user: MS, body: { date: today, entries: [{ tech_id: tid, status: 'Present' }] } }); t('already marked in the other shop that day -> 409', r.status === 409);
    r = await S('post', '/loans', { slug: 'wheel-shop', user: WH, body: { tech_id: tid, to_shop: 'machine-shop', from_date: today } }); t('overlapping loan refused', r.status === 409 || r.status === 404);
    r = await S('post', '/loans/:id/end', { slug: 'wheel-shop', user: WH, params: { id: lid } }); t('home shop recalls', r.status === 200 && r.body.status === 'Recalled');
    t('back in the home list after recall', (await S('get', '/technicians', { slug: 'wheel-shop', user: WH, query: { date: today } })).body.technicians.some(x => x.id === tid));
    // history, permissions, stats
    r = await G('get', '/technicians/:id/history', { user: PCO, params: { id: tid } }); t('technician history: timeline + loans', r.body.timeline.length === 1 && r.body.loans.length === 1 && r.body.timeline[0].shop === 'Wheel & Bogie Shop');
    r = await S('get', '/dpr', { slug: 'wheel-shop', user: PCO, query: { date: today } }); t('PCO can read a shop day', r.status === 200);
    r = await S('get', '/dpr', { slug: 'wheel-shop', user: { id: 999, role: 'RPF' }, query: { date: today } }); t('RPF cannot read shop DPR', r.status === 403);
    r = await S('get', '/stats', { slug: 'wheel-shop', user: WH, query: {} }); t('stats endpoint works', r.status === 200 && Array.isArray(r.body.by_technician), r.body);
    console.log(`shop-ops checks: ${ok} passed, ${bad} failed`);
})().catch(e => { console.error(e); process.exit(1) });
