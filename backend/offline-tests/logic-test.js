process.env.NODE_ENV='test';
const path = require('path');
const ROOT = path.join(__dirname, '..');
const h = require(path.join(ROOT, 'lib/helpers'));
const db = require(path.join(ROOT, 'config/db'));
const P = require(path.join(ROOT, 'lib/passport'));
const { notifyShops } = require(path.join(ROOT, 'lib/notify'));

(async () => {
  let ok = 0, bad = 0; const t = (n, c) => { c ? ok++ : (bad++, console.log('FAIL', n)); };
  t('addMonths clamp', h.addMonths('2026-08-31', 6) === '2027-02-28');
  t('addMonths +3', h.addMonths('2026-11-12', 3) === '2027-02-12');
  const base = P.scheduleStatus('MOH', '2025-11-12', '2026-10-29', 0);
  const ext = P.scheduleStatus('MOH', '2025-11-12', '2026-10-29', 3);
  t('MOH base due', base.due_on === '2026-11-12');
  t('MOH extended due +3m', ext.due_on === '2027-02-12' && ext.base_due_on === '2026-11-12' && ext.extension_months === 3);
  const bar0 = P.scheduleStatus('MOH', '2025-01-01', '2026-10-29', 0).status;
  t('barred without ext', bar0 === 'barred');
  const [c] = await db.query("SELECT id FROM coaches LIMIT 1"); const cid = c[0].id;
  await db.query("INSERT INTO coach_examinations (sheet_no,coach_id,schedule,examined_on,shop_slug,shop_name,examiner_name,examiner_role,fit,defects_count,sections) VALUES ('X1',?,?,?,?,?,?,?,1,0,'[]')", [cid, 'MOH', '2025-11-12', 'carriage-wagon', 'C&W', 't', 'SSE_CW_WS']);
  await db.query("INSERT INTO coach_examinations (sheet_no,coach_id,schedule,examined_on,shop_slug,shop_name,examiner_name,examiner_role,fit,defects_count,sections) VALUES ('X2',?,?,?,?,?,?,?,1,0,'[]')", [cid, 'C', '2026-10-20', 'cw-tdh-shed', 'Shed', 't', 'SSE_CW_SHED']);
  const last = await P.lastExaminations([cid]);
  t('last MOH read', last[cid].MOH === '2025-11-12');
  await db.query("INSERT INTO coach_extensions (coach_id,schedule,ext_no,months,cycle_last_on,previous_due,new_due,adme_name,adme_letter_no,adme_letter_date,schedule_c_exam_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)", [cid, 'MOH', 1, 3, '2025-11-12', '2026-11-12', '2027-02-12', 'ADME', 'L/1', '2026-10-21', 2]);
  const em = await P.extensionMonths([cid], last);
  t('ext months counted for same cycle', em[cid].MOH === 3);
  const em2 = await P.extensionMonths([cid], { [cid]: { MOH: '2026-11-20' } });
  t('ext resets after new overhaul', !em2[cid]);
  let dup = false;
  try {
    await db.query("INSERT INTO coach_extensions (coach_id,schedule,ext_no,months,cycle_last_on,previous_due,new_due,adme_name,adme_letter_no,adme_letter_date,schedule_c_exam_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)", [cid, 'MOH', 2, 3, '2025-11-12', 'a', 'b', 'x', 'y', '2026-10-22', 2]);
  } catch (e) {
    dup = (e.code === 'ER_DUP_ENTRY' || e.message?.includes('UNIQUE'));
  }
  t('one Schedule C cannot back two extensions', dup);
  await notifyShops(db, ['carpenter', 'welding', 'carpenter'], { type: 'defect_memo', title: 'T', body: 'b' }, 'welding');
  const [n] = await db.query("SELECT * FROM notifications");
  t('notify dedupes + skips sender', n.length === 1 && n[0].recipient_shop_slug === 'carpenter');
  for (const tb of ['calendar_files', 'office_memos', 'office_memo_recipients', 'shop_materials', 'annexure3_records']) {
    try { await db.query(`SELECT COUNT(*) FROM ${tb}`); } catch (e) { t('table ' + tb, false); }
  }
  console.log(`logic checks: ${ok} passed, ${bad} failed`);
})().catch(e => { console.error(e); process.exit(1) });
