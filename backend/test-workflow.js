// Run: NODE_ENV=test PORT=3199 node server.js &  then  PORT=3199 node test-workflow.js
const B = `http://localhost:${process.env.PORT || 3199}/api`;
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  PASS', m); } else { fail++; console.log('  FAIL', m); } };
async function call(path, { method = 'GET', body, token } = {}) {
  const r = await fetch(B + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}
const login = async (id) => (await call('/auth/login', { method: 'POST', body: { identifier: id, password: 'password123' } })).data.token;
(async () => {
  const [ic, shed, ws, pco, rpf, ms] = await Promise.all(['IC-TDH-001', 'SSE-CWSHED-001', 'SSE-CWWS-001', 'PCO-TDH-001', 'RPF-TDH-001', 'SSE-MS-001'].map(login));
  // calendar: only IC/TDH
  ok((await call('/calendar/2026-11', { method: 'PUT', token: ws, body: { weeklyOff: [0], holidays: [] } })).status === 403, 'C&W SSE cannot edit calendar');
  ok((await call('/calendar/2026-11', { method: 'PUT', token: ic, body: { weeklyOff: [0], holidays: [{ date: '2026-11-12', name: 'Diwali' }] } })).status === 200, 'IC/TDH publishes calendar');
  ok((await call('/calendar/2026-11', { method: 'PUT', token: ic, body: { weeklyOff: [0], holidays: [{ date: '2026-12-01', name: 'x' }] } })).status === 400, 'holiday outside month rejected');
  // role split
  const sheet = (state, extra = {}) => [{ title: 'Running gear', items: [{ text: 'Springs', state, ...extra }] }];
  ok((await call('/examinations', { method: 'POST', token: ws, body: { coach_id: 1, schedule: 'A', sections: sheet('ok') } })).status === 403, 'workshop SSE cannot record Schedule A');
  ok((await call('/examinations', { method: 'POST', token: shed, body: { coach_id: 1, schedule: 'POH', sections: sheet('ok') } })).status === 403, 'shed SSE cannot record POH');
  ok((await call('/examinations', { method: 'POST', token: shed, body: { coach_id: 1, schedule: 'A', sections: sheet('defect') } })).status === 400, 'defect without shop rejected');
  // defect -> memo -> shop completes -> reflected
  const ex = await call('/examinations', { method: 'POST', token: shed, body: { coach_id: 1, schedule: 'A', sections: sheet('defect', { defect: { shop_slug: 'machine-shop', severity: 'Major', description: 'Spring broken' } }) } });
  ok(ex.status === 201 && ex.data.defects.length === 1, 'defect raised and memo sent');
  const memoId = ex.data.defects[0].memo_id;
  let p = (await call('/passport/1', { token: ic })).data;
  ok(p.open_defects.length === 1 && p.schedules.find((s) => s.id === 'A').last_on, 'passport shows open defect + Schedule A');
  ok((await call(`/memos/${memoId}/complete`, { method: 'PATCH', token: (await login('SSE-WLD-001')), body: {} })).status === 403, 'wrong shop cannot complete memo');
  ok((await call(`/memos/${memoId}/receive`, { method: 'PATCH', token: ms })).status === 200, 'Machine Shop receives');
  ok((await call(`/memos/${memoId}/complete`, { method: 'PATCH', token: ms, body: { remarks: 'Spring replaced' } })).status === 200, 'Machine Shop completes');
  p = (await call('/passport/1', { token: ic })).data;
  ok(p.open_defects.length === 0 && p.rectified_defects.length === 1, 'fix reflected on coach passport');
  const hold = (await call('/holding?shop=machine-shop', { token: ms })).data;
  ok(hold.coaches.every((c) => c.work_orders.length === 0), 'work order gone from shop list');
  // POH visit with digital signatures
  const v = (await call('/visits', { method: 'POST', token: rpf, body: { coach_id: 1, visit_type: 'POH' } })).data;
  ok(v.visit_no && v.next_step.role === 'RPF', 'POH visit opened, RPF next');
  ok((await call(`/visits/${v.id}/sign`, { method: 'POST', token: pco, body: { password: 'password123' } })).status === 403, 'PCO cannot sign before RPF');
  ok((await call(`/visits/${v.id}/sign`, { method: 'POST', token: rpf, body: { password: 'wrong' } })).status === 401, 'wrong password rejected');
  const sign = (t) => call(`/visits/${v.id}/sign`, { method: 'POST', token: t, body: { password: 'password123', visit_type: 'POH' } });
  ok((await sign(rpf)).status === 200, 'RPF gate-in signed');
  ok((await call(`/visits/${v.id}/sign`, { method: 'POST', token: pco, body: { password: 'password123', visit_type: 'MOH' } })).status === 409, 'PCO must confirm the registered type (POH) before signing');
  ok((await sign(pco)).status === 200, 'PCO incoming signed');
  ok((await call(`/visits/${v.id}/type`, { method: 'PATCH', token: pco, body: { visit_type: 'MOH' } })).status === 403, 'type is locked after PCO signs (PCO cannot change it)');
  const afterPco = (await call('/holding?shop=carriage-wagon', { token: ws })).data;
  ok(afterPco.count === 1 && afterPco.coaches[0].category === 'POH' && afterPco.coaches[0].assignment.job_status === 'Pending', 'coach appears on the C&W Shop list as soon as PCO signs');
  ok((await call('/notifications', { token: ws })).data.notifications.some((n) => n.type === 'coach_received'), 'C&W Shop bell announces the coach sent by PCO');
  ok((await sign(ws)).status === 409, 'cannot sign sheet before saving');
  const tpl = (await call(`/visits/${v.id}`, { token: ws })).data.sheet_template.incoming;
  ok(tpl.some((sec) => sec.items.some((t) => /Roller bearings: dismount/.test(t))) && !tpl.some((sec) => sec.items.some((t) => /not dismantled unless/.test(t))), 'POH coach gets the POH checklist only');
  ok((await call(`/visits/${v.id}/sheet/incoming`, { method: 'PUT', token: ws, body: { sections: [{ title: 'Underframe', items: [{ text: 'Clean then check for rot', state: 'ok' }] }] } })).status === 400, 'a partial / other-type sheet is rejected');
  const inSheet = { sections: tpl.map((sec) => ({ title: sec.title, items: sec.items.map((text) => ({ text, state: 'ok' })) })) };
  ok((await call(`/visits/${v.id}/sheet/incoming`, { method: 'PUT', token: ws, body: inSheet })).status === 200, 'incoming sheet saved');
  ok((await sign(ws)).status === 200, 'SSE C&W/WS signed incoming sheet');
  ok((await sign(ic)).status === 200, 'IC/TDH accepted');
  let d = (await call(`/visits/${v.id}`, { token: ic })).data;
  ok(d.status === 'IN_WORKSHOP' && d.target_date, 'in workshop with working-day target ' + d.target_date);
  ok((await call('/holding?shop=carriage-wagon', { token: ws })).data.count === 1, 'coach held by C&W workshop');
  ok((await call('/holding?shop=cw-tdh-shed', { token: shed })).data.coaches.every((c) => c.coach_id !== 1), 'coach left running shed');
  ok((await call(`/visits/${v.id}/sheet/outgoing`, { method: 'PUT', token: ws, body: { sections: [{ title: 'Bogies', items: [{ text: 'Wheel dia', state: 'defect', defect: { shop_slug: 'wheel-shop', description: 'x' } }] }] } })).status === 400, 'outgoing sheet refuses defects');
  const outSheet = { sections: [{ title: 'Bogies', items: [{ text: 'Wheel dia', state: 'ok' }] }] };
  await call(`/visits/${v.id}/sheet/outgoing`, { method: 'PUT', token: ws, body: outSheet });
  for (const t of [ws, pco, ic, rpf]) ok((await sign(t)).status === 200, 'outgoing signature');
  d = (await call(`/visits/${v.id}`, { token: ic })).data;
  ok(d.status === 'COMPLETED' && d.verification.valid, 'visit completed, signature chain valid');
  p = (await call('/passport/1', { token: ic })).data;
  ok(p.last_poh.last_on === d.completed_on && p.location.shop_slug === 'cw-tdh-shed', 'passport: last POH updated, coach back at shed');

  // ---- coach routes need a login (item 9)
  ok((await call('/coaches', { method: 'POST', body: { coach_number: 'ZZ-1', coach_type: 'FCZ', built_year: 1970 } })).status === 401, 'creating a coach without a token is rejected');
  ok((await call('/coaches/1', { method: 'DELETE' })).status === 401, 'deleting a coach without a token is rejected');

  // ---- calendar PDF stored on the server (multer)
  const pdfForm = (bytes, name, type) => { const f = new FormData(); f.append('file', new Blob([bytes], { type }), name); return f; };
  const up = (t, form) => fetch(`${B}/calendar/files`, { method: 'POST', headers: { Authorization: `Bearer ${t}` }, body: form }).then(async (r) => ({ status: r.status, data: await r.json().catch(() => ({})) }));
  ok((await up(ws, pdfForm('%PDF-1.4 test', 'cal.pdf', 'application/pdf'))).status === 403, 'only IC/TDH can upload the calendar PDF');
  ok((await up(ic, pdfForm('hello', 'cal.txt', 'text/plain'))).status === 400, 'non-PDF upload rejected');
  ok((await up(ic, pdfForm('not really a pdf', 'fake.pdf', 'application/pdf'))).status === 400, 'file without PDF header rejected');
  const stored = await up(ic, pdfForm('%PDF-1.4\n%test\n', 'nov-calendar.pdf', 'application/pdf'));
  ok(stored.status === 201 && stored.data.id, 'IC/TDH uploads calendar PDF');
  const pub = await call('/calendar/2026-12', { method: 'PUT', token: ic, body: { weeklyOff: [0], holidays: [], file: { id: stored.data.id } } });
  ok(pub.status === 200 && pub.data.file && pub.data.file.id === stored.data.id, 'calendar published with the stored PDF');
  const dl = await fetch(`${B}/calendar/files/${stored.data.id}`, { headers: { Authorization: `Bearer ${pco}` } });
  ok(dl.status === 200 && /pdf/.test(dl.headers.get('content-type') || ''), 'any signed-in user (PCO) can open the calendar PDF');
  ok((await fetch(`${B}/calendar/files/${stored.data.id}`)).status === 401, 'calendar PDF needs a login');
  ok((await call('/calendar/2026-12', { method: 'PUT', token: ic, body: { weeklyOff: [0], holidays: [], file: { id: 99999 } } })).status === 400, 'publishing an unknown PDF id rejected');

  // ---- notifications (bell): the Machine Shop got the defect memo raised earlier
  const bell = (await call('/notifications', { token: ms })).data;
  ok(bell.notifications.some((n) => n.type === 'defect_memo' && /Defect memo/.test(n.title)) && bell.unread >= 1, 'defect memo shows in the receiving shop bell');
  const firstId = bell.notifications[0].id;
  ok((await call(`/notifications/${firstId}/read`, { method: 'PATCH', token: ms, body: {} })).status === 200, 'notification marked read');
  ok((await call(`/notifications/${firstId}/read`, { method: 'PATCH', token: pco, body: {} })).status === 404, 'another shop cannot mark it read');

  // ---- office memos in the backend
  const om = await call('/office-memos', { method: 'POST', token: ms, body: { to: ['welding'], cc: ['administration'], subject: 'Jig needed', body: 'Please fabricate a jig', priority: 'Urgent' } });
  ok(om.status === 201 && /MEMO\/\d{4}\/001$/.test(om.data.ref_no) && om.data.recipients.length === 2, 'office memo stored with numbered reference');
  const wld = await login('SSE-WLD-001');
  ok((await call('/notifications', { token: wld })).data.notifications.some((n) => n.type === 'memo'), 'receiving shop bell shows the memo');
  ok((await call(`/office-memos/${om.data.id}/recipient`, { method: 'PATCH', token: wld, body: { action: 'receive' } })).status === 200, 'receiver confirms receipt');
  ok((await call('/notifications', { token: ms })).data.notifications.some((n) => n.type === 'memo_ack'), 'sender is told in the bell');
  ok((await call(`/office-memos/${om.data.id}/recipient`, { method: 'PATCH', token: pco, body: { action: 'receive' } })).status === 403, 'non-recipient cannot confirm a memo');
  ok((await call('/office-memos', { token: wld })).data.length === 1, 'memo list is scoped to the shop');

  // ---- materials in the backend
  const mat = await call('/materials', { method: 'POST', token: ms, body: { item: 'Brake block', qty: 4, unit: 'pcs', coach: '26' } });
  ok(mat.status === 201, 'material request stored');
  ok((await call('/materials', { token: ms })).data.length === 1 && (await call('/materials', { token: wld })).data.length === 0, 'materials are per shop');
  ok((await call(`/materials/${mat.data.id}`, { method: 'PATCH', token: wld, body: { status: 'Issued' } })).status === 403, 'other shop cannot change the material');
  ok((await call(`/materials/${mat.data.id}`, { method: 'PATCH', token: ms, body: { status: 'Allocated' } })).status === 200, 'shop updates material status');

  // ---- MOH/POH extension (Annexure 2 s2001): POH twice, ADME letter + extra Schedule C each time
  const sheetC = () => call('/examinations', { method: 'POST', token: shed, body: { coach_id: 1, schedule: 'C', sections: sheet('ok') } });
  const ext = (c, extra = {}) => call('/extensions', { method: 'POST', token: ws, body: { coach_id: 1, schedule: 'POH', adme_name: 'ADME/TDH', adme_letter_no: 'ADME/25', adme_letter_date: new Date().toISOString().slice(0, 10), schedule_c_exam_id: c, ...extra } });
  const c1 = (await sheetC()).data; const c2 = (await sheetC()).data; const c3 = (await sheetC()).data;
  const cid = (x) => x.id || x.examination_id || (x.examination && x.examination.id);
  ok((await call('/extensions', { method: 'POST', token: shed, body: { coach_id: 1, schedule: 'POH' } })).status === 403, 'running-shed SSE cannot record an extension');
  ok((await ext(cid(c1), { adme_letter_no: '' })).status === 400, 'extension without the ADME written permission rejected');
  ok((await call('/extensions', { method: 'POST', token: ws, body: { coach_id: 1, schedule: 'B' } })).status === 400, 'only MOH/POH can be extended');
  const before = (await call('/passport/1', { token: ic })).data.last_poh;
  const e1 = await ext(cid(c1));
  ok(e1.status === 201 && e1.data.ext_no === 1, 'POH extension 1 granted');
  ok((await ext(cid(c1))).status === 409, 'the same Schedule C cannot back a second extension');
  const e2 = await ext(cid(c2));
  ok(e2.status === 201 && e2.data.ext_no === 2, 'POH extension 2 granted');
  ok((await ext(cid(c3))).status === 409, 'POH cannot be extended a third time');
  const after = (await call('/passport/1', { token: ic })).data;
  ok(after.last_poh.extension_months === 6 && after.last_poh.due_on > before.due_on, 'passport due date moved by 6 months');
  ok(after.extensions.length === 2, 'passport lists both extensions');
  ok((await call('/extensions?coach_id=1', { token: ic })).data.eligibility.POH.remaining === 0, 'eligibility shows no POH extension left');

  // ---- Annexure 3 forms
  const today = new Date().toISOString().slice(0, 10);
  ok((await call('/forms', { method: 'POST', token: shed, body: { form_type: 'cleaning', coach_id: 1, record_date: today, data: { rows: [] } } })).status === 201, 'running shed records a weekly cleaning schedule');
  ok((await call('/forms', { method: 'POST', token: shed, body: { form_type: 'wheel_pressing', coach_id: 1, record_date: today, data: { wheel_no: 'W1', axle_no: 'A1' } } })).status === 403, 'only the workshop SSE records wheel pressing');
  ok((await call('/forms', { method: 'POST', token: ws, body: { form_type: 'wheel_pressing', coach_id: 1, record_date: today, data: { wheel_no: 'W1' } } })).status === 400, 'wheel pressing needs wheel and axle numbers');
  ok((await call('/forms', { method: 'POST', token: ws, body: { form_type: 'wheel_pressing', coach_id: 1, record_date: today, data: { wheel_no: 'W1', axle_no: 'A1', press_force: '28' } } })).status === 201, 'workshop records a wheel pressing record');
  ok((await call('/forms', { method: 'POST', token: ws, body: { form_type: 'repair_book', coach_id: 1, record_date: today, data: { work_done: 'Brake blocks renewed' } } })).status === 201, 'repair book entry added');
  const book = (await call('/forms/repair-book/1', { token: ic })).data;
  ok(book.entries.some((e) => e.kind === 'Book entry') && book.entries.some((e) => /examination/.test(e.kind) && e.ref) && book.entries.some((e) => /extension/.test(e.kind)), 'repair book history merges entries, check sheets and extensions');


  // ---- IC/TDH creates SSE logins from the frontend (User Management)
  ok((await call('/auth/register', { method: 'POST', body: { employee_id: 'HACK-1', name: 'Hacker', email: 'h@x.in', password: 'x12345678', role: 'ADMIN', section: 'x' } })).status === 401, 'public self-registration is closed');
  ok((await call('/users', { token: ws })).status === 403, 'a workshop SSE cannot open user management');
  ok((await call('/users', { method: 'POST', token: pco, body: { name: 'No Way', position: 'SSE', shop_slug: 'painting' } })).status === 403, 'PCO cannot create users');
  const made = await call('/users', { method: 'POST', token: ic, body: { name: 'Anita Rai', position: 'SSE', shop_slug: 'painting', email: 'anita@dhr.test', phone: '9000000001' } });
  ok(made.status === 201 && made.data.credentials.temp_password, 'IC/TDH creates an SSE for the Painting shop');
  const newLogin = await call('/auth/login', { method: 'POST', body: { identifier: made.data.credentials.login_id, password: made.data.credentials.temp_password } });
  ok(newLogin.status === 200 && newLogin.data.user.shop_slug === 'painting', 'the new SSE logs in and is assigned to Painting');
  const newTok = newLogin.data.token;
  ok((await call('/calendar/2027-01', { method: 'PUT', token: newTok, body: { weeklyOff: [0], holidays: [] } })).status === 403, 'the new SSE still cannot edit the calendar');
  ok((await call('/notifications', { token: newTok })).data.shop === 'painting', 'the new SSE sees the Painting shop bell');
  ok((await call('/users', { method: 'POST', token: ic, body: { name: 'Another One', position: 'SSE', shop_slug: 'painting' } })).status === 409, 'a second SSE for the same shop needs confirmation');
  ok((await call(`/users/${made.data.user.id}`, { method: 'PATCH', token: ic, body: { is_active: false } })).status === 200, 'IC/TDH deactivates the user');
  ok((await call('/notifications', { token: newTok })).status === 403, 'a deactivated user token stops working at once');
  ok((await call('/auth/login', { method: 'POST', body: { identifier: made.data.credentials.login_id, password: made.data.credentials.temp_password } })).status === 403, 'a deactivated user cannot log in');

  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
