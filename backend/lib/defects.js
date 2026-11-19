const { shopBySlug } = require('../config/shops');
const { notifyShops } = require('./notify');

const SEVERITIES = ['Minor', 'Major', 'Critical'];
const PRIORITY_OF = { Minor: 'Medium', Major: 'High', Critical: 'Critical' };

async function nextMemoNumber(conn) {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const [rows] = await conn.query('SELECT COUNT(*) AS count FROM inter_shop_memos WHERE memo_number LIKE ?', [`MEMO-${dateStr}-%`]);
  return `MEMO-${dateStr}-${String((Number(rows[0]?.count) || 0) + 1).padStart(4, '0')}`;
}

/**
 * Validates the defect items of a check sheet. Every item marked "defect" must say what is wrong and
 * which shop must rectify it (the shop dropdown in the checklist).
 * Returns { items, errors } - items is the flattened list of defect entries.
 */
function collectDefects(sections) {
  const items = []; const errors = [];
  (sections || []).forEach((sec) => (sec.items || []).forEach((it, i) => {
    if (it.state !== 'defect') return;
    const where = `"${sec.title}" item ${i + 1}`;
    const d = it.defect || {};
    const shop = shopBySlug(d.shop_slug);
    if (!shop || !shop.receivesDefects) { errors.push(`${where}: choose the shop that must rectify this defect.`); return; }
    const description = String(d.description || it.remark || '').trim();
    if (!description) { errors.push(`${where}: describe the defect.`); return; }
    const severity = SEVERITIES.includes(d.severity) ? d.severity : 'Major';
    items.push({ section_title: sec.title, item_text: it.text, description, severity, shop });
  }));
  return { items, errors };
}

/**
 * Creates a defect row and the inter-shop memo that sends it to the chosen shop, inside the caller's transaction.
 * The memo and the defect point at each other, so completing the memo later marks the defect rectified.
 */
async function raiseDefect(conn, { coach, user, fromShop, schedule, examinationId, visitId, defect }) {
  const [d] = await conn.query(
    `INSERT INTO coach_defects (coach_id, examination_id, visit_id, schedule, section_title, item_text, description, severity,
       raised_by_id, raised_by_name, raised_shop_slug, assigned_shop_slug, assigned_shop_code, assigned_shop_name, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Open')`,
    [coach.id, examinationId || null, visitId || null, schedule || null, defect.section_title, defect.item_text, defect.description, defect.severity,
      user.id, user.name, fromShop.slug, defect.shop.slug, defect.shop.code, defect.shop.name]);
  const defectId = d.insertId;
  const memoNumber = await nextMemoNumber(conn);
  const work = `[${schedule ? `Schedule ${schedule} - ` : ''}${defect.item_text}] ${defect.description}`;
  const [m] = await conn.query(
    `INSERT INTO inter_shop_memos (memo_number, coach_id, sender_shop_code, sender_shop_name, sender_sse_id,
       receiver_shop_code, receiver_shop_name, component_name, quantity, work_required, priority, status, remarks, defect_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 'Dispatched', ?, ?)`,
    [memoNumber, coach.id, fromShop.code, fromShop.name, user.id, defect.shop.code, defect.shop.name,
      defect.section_title, work, PRIORITY_OF[defect.severity], `Defect #${defectId} raised in inspection checklist (${defect.severity})`, defectId]);
  await conn.query("UPDATE coach_defects SET memo_id = ?, memo_number = ?, status = 'Memo sent' WHERE id = ?", [m.insertId, memoNumber, defectId]);
  await conn.query(
    `INSERT INTO inter_shop_memo_logs (memo_id, action, performed_by_id, shop_code, shop_name, notes) VALUES (?, 'Dispatched', ?, ?, ?, ?)`,
    [m.insertId, user.id, fromShop.code, fromShop.name, `Defect memo sent from inspection checklist to ${defect.shop.name}`]);
  // The bell of the receiving shop: it sees the defect memo the moment the checklist is saved.
  await notifyShops(conn, [defect.shop.slug], {
    type: 'defect_memo', title: `Defect memo ${memoNumber} from ${fromShop.name}`,
    body: `Coach ${coach.coach_number || coach.id}: ${defect.item_text} - ${defect.description} (${defect.severity})`,
    metadata: { memoId: m.insertId, defectId, coachId: coach.id, severity: defect.severity },
  }, null, user.id);
  return { defect_id: defectId, memo_id: m.insertId, memo_number: memoNumber, shop: defect.shop.name, severity: defect.severity };
}

module.exports = { collectDefects, raiseDefect, SEVERITIES };
