const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const sharp = require('sharp');
const db = require('../config/db');
const { verifyToken } = require('../middleware/authMiddleware');
const { shopBySlug } = require('../config/shops');
const { notifyShops } = require('../lib/notify');
const { actingShop } = require('../lib/actor');
const { parseJson } = require('../lib/helpers');

const SIGNATURES_DIR = path.join(__dirname, '..', 'uploads', 'signatures');

router.use(verifyToken);
const STATUSES = ['Pending', 'Received', 'In progress', 'Completed'];
const CODES = { 'machine-shop': 'MS', 'carriage-wagon': 'C&W', electrical: 'ELEC', 'wheel-shop': 'WHL', 'boiler-welding': 'B&W', blacksmith: 'BS', 'tin-copper': 'T&C', erecting: 'ERC', 'admin-stores': 'ADM/STR', carpenter: 'CARP', welding: 'WLD', administration: 'ADMN' };
const label = (slug) => (shopBySlug(slug) || {}).name || slug;

async function memosWhere(where, params) {
  const [rows] = await db.query(`SELECT * FROM office_memos ${where} ORDER BY id DESC LIMIT 500`, params);
  if (!rows.length) return [];
  const memoIds = rows.map((r) => r.id);
  const [recs] = await db.query(`SELECT * FROM office_memo_recipients WHERE memo_id IN (${memoIds.map(() => '?').join(', ')})`, memoIds);
  let sigs = [];
  try {
    const [sigRows] = await db.query(`SELECT * FROM memo_signatures WHERE memo_id IN (${memoIds.map(() => '?').join(', ')}) ORDER BY id ASC`, memoIds);
    sigs = sigRows;
  } catch (_) { }

  return rows.map((m) => ({
    id: m.id, ref_no: m.ref_no, from_shop_id: m.from_shop_slug, from_name: m.from_name, from_designation: m.from_designation,
    subject: m.subject, body: m.body, priority: m.priority, attachments: parseJson(m.attachments, []), conversation_id: m.conversation_id, created_at: m.created_at,
    recipients: recs.filter((r) => r.memo_id === m.id).map((r) => ({ shop_id: r.shop_slug, role: r.role, status: r.status, received_at: r.received_at, received_by: r.received_by, completed_at: r.completed_at, remark: r.remark || '' })),
    signatures: sigs.filter((s) => s.memo_id === m.id).map((s) => ({
      id: s.id,
      employee_id: s.employee_id,
      signer_name: s.signer_name,
      role: s.role,
      designation: s.designation,
      has_image: Number(s.signature_id) > 0,
      signature_id: s.signature_id,
      memo_hash: s.memo_hash,
      signed_at: s.signed_at,
      signature_url: Number(s.signature_id) > 0 ? `/api/office-memos/${m.id}/signatures/${s.id}` : null,
    })),
  }));
}
const one = async (id) => (await memosWhere('WHERE id = ?', [id]))[0] || null;

// GET /api/office-memos?shop=&all=1
router.get('/', async (req, res) => {
  try {
    const shop = await actingShop(req.user, req.query.shop);
    const all = req.query.all === '1' && ['ADMIN', 'MASTER', 'DME', 'AME', 'IC_TDH', 'DIRECTOR'].includes(req.user.role);
    res.json(all ? await memosWhere('', []) : await memosWhere('WHERE from_shop_slug = ? OR id IN (SELECT memo_id FROM office_memo_recipients WHERE shop_slug = ?)', [shop, shop]));
  } catch (e) { console.error('office memos list:', e); res.status(500).json({ error: 'Failed to load memos' }); }
});

// GET /api/office-memos/:id - one memo (sender, a recipient shop, or an official); used when a notification opens a memo
router.get('/:id', async (req, res) => {
  try {
    const memo = await one(req.params.id);
    if (!memo) return res.status(404).json({ error: 'Memo not found' });
    const me = await actingShop(req.user, req.query.shop);
    const official = ['ADMIN', 'MASTER', 'DME', 'AME', 'IC_TDH', 'DIRECTOR'].includes(req.user.role);
    if (!official && memo.from_shop_id !== me && !memo.recipients.some((r) => r.shop_id === me)) return res.status(403).json({ error: 'This memo was not sent to your shop' });
    res.json(memo);
  } catch (e) { console.error('office memo get:', e); res.status(500).json({ error: 'Failed to load the memo' }); }
});

// POST /api/office-memos
router.post('/', async (req, res) => {
  try {
    const b = req.body || {};
    const from = await actingShop(req.user, b.fromShopId);
    const to = (b.to || []).filter((s) => shopBySlug(s)); const cc = (b.cc || []).filter((s) => shopBySlug(s) && !to.includes(s));
    if (!String(b.subject || '').trim() || !String(b.body || '').trim()) return res.status(400).json({ error: 'A memo needs a subject and a message.' });
    if (!to.length) return res.status(400).json({ error: 'Select at least one shop to send this memo to.' });
    const year = new Date().getFullYear();
    const [cnt] = await db.query('SELECT COUNT(*) AS n FROM office_memos WHERE ref_no LIKE ?', [`%/MEMO/${year}/%`]);
    const refNo = `DHR/TDH/${CODES[from] || 'SHOP'}/MEMO/${year}/${String(Number(cnt[0].n) + 1).padStart(3, '0')}`;
    const priority = b.priority === 'Urgent' ? 'Urgent' : 'Normal';
    const [m] = await db.query('INSERT INTO office_memos (ref_no, from_shop_slug, from_name, from_designation, subject, body, priority, attachments, created_by_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [refNo, from, b.fromName || req.user.name, b.fromDesignation || null, String(b.subject).trim().slice(0, 255), String(b.body).trim(), priority, JSON.stringify(b.attachments || []), req.user.id]);
    for (const [slug, role] of [...to.map((s) => [s, 'to']), ...cc.map((s) => [s, 'cc'])]) {
      await db.query('INSERT INTO office_memo_recipients (memo_id, shop_slug, role) VALUES (?, ?, ?)', [m.insertId, slug, role]);
    }
    await notifyShops(db, [...to, ...cc], { type: 'memo', title: `${priority === 'Urgent' ? 'URGENT memo' : 'New memo'} from ${label(from)}`, body: `${refNo} — ${String(b.subject).trim()}`, metadata: { memoId: m.insertId, fromShopId: from } }, from, req.user.id);
    res.status(201).json(await one(m.insertId));
  } catch (e) { console.error('office memo create:', e); res.status(500).json({ error: 'Failed to send the memo' }); }
});

// PATCH /api/office-memos/:id/recipient  { shop_id, action: 'receive' | 'status', status, remark }
router.patch('/:id/recipient', async (req, res) => {
  try {
    const memo = await one(req.params.id); if (!memo) return res.status(404).json({ error: 'Memo not found' });
    const me = await actingShop(req.user, req.body.shop_id);
    const rec = memo.recipients.find((r) => r.shop_id === me);
    if (!rec) return res.status(403).json({ error: 'Your shop is not a recipient of this memo' });
    const { action, remark = '' } = req.body;
    if (action === 'receive') {
      await db.query("UPDATE office_memo_recipients SET status = 'Received', received_at = CURRENT_TIMESTAMP, received_by = ? WHERE memo_id = ? AND shop_slug = ?", [req.user.name, memo.id, me]);
      await notifyShops(db, [memo.from_shop_id], { type: 'memo_ack', title: `${label(me)} received your memo`, body: `${memo.ref_no} — confirmed by ${req.user.name}`, metadata: { memoId: memo.id, shopId: me } }, me, req.user.id);
    } else if (action === 'status') {
      if (!STATUSES.includes(req.body.status)) return res.status(400).json({ error: `status must be one of ${STATUSES.join(', ')}` });
      await db.query('UPDATE office_memo_recipients SET status = ?, remark = ?, completed_at = ? WHERE memo_id = ? AND shop_slug = ?',
        [req.body.status, remark, req.body.status === 'Completed' ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null, memo.id, me]);
      await notifyShops(db, [memo.from_shop_id], { type: 'memo_ack', title: `${label(me)}: memo ${req.body.status.toLowerCase()}`, body: `${memo.ref_no}${remark ? ` — ${remark}` : ''}`, metadata: { memoId: memo.id, shopId: me, status: req.body.status } }, me, req.user.id);
    } else return res.status(400).json({ error: "action must be 'receive' or 'status'" });
    res.json(await one(memo.id));
  } catch (e) { console.error('office memo recipient:', e); res.status(500).json({ error: 'Failed to update the memo' }); }
});

// POST /api/office-memos/:id/tag { shop_ids }  - sender shop (or an official) tags more shops
router.post('/:id/tag', async (req, res) => {
  try {
    const memo = await one(req.params.id); if (!memo) return res.status(404).json({ error: 'Memo not found' });
    const me = await actingShop(req.user, req.body.by_shop_id);
    const fresh = (req.body.shop_ids || []).filter((s) => shopBySlug(s) && !memo.recipients.some((r) => r.shop_id === s));
    for (const s of fresh) await db.query("INSERT INTO office_memo_recipients (memo_id, shop_slug, role) VALUES (?, ?, 'cc')", [memo.id, s]);
    await notifyShops(db, fresh, { type: 'memo', title: `${label(me)} tagged your shop on a memo`, body: `${memo.ref_no} — ${memo.subject}`, metadata: { memoId: memo.id, fromShopId: me } }, me, req.user.id);
    res.json(await one(memo.id));
  } catch (e) { res.status(500).json({ error: 'Failed to tag shops' }); }
});

// POST /api/office-memos/:id/remind
router.post('/:id/remind', async (req, res) => {
  try {
    const memo = await one(req.params.id); if (!memo) return res.status(404).json({ error: 'Memo not found' });
    const me = await actingShop(req.user);
    const pending = memo.recipients.filter((r) => r.status === 'Pending').map((r) => r.shop_id);
    await notifyShops(db, pending, { type: 'memo', title: 'Reminder: memo awaiting your confirmation', body: `${memo.ref_no} — ${memo.subject}`, metadata: { memoId: memo.id, fromShopId: me } }, me, req.user.id);
    res.json({ reminded: pending.length });
  } catch (e) { res.status(500).json({ error: 'Failed to send reminders' }); }
});

// POST /api/office-memos/:id/sign  { password }
router.post('/:id/sign', async (req, res) => {
  try {
    const memo = await one(req.params.id);
    if (!memo) return res.status(404).json({ error: 'Memo not found' });
    const { password } = req.body || {};
    if (!password) return res.status(400).json({ error: 'Password re-entry is required to sign this memo.' });

    // Verify user password
    const [empRows] = await db.query('SELECT * FROM employees WHERE id = ?', [req.user.id]);
    if (!empRows.length) return res.status(401).json({ error: 'User not found' });
    const emp = empRows[0];
    const validPw = await bcrypt.compare(String(password), emp.password);
    if (!validPw) return res.status(401).json({ error: 'Incorrect password. Memo was not signed.' });

    // Role check:
    // 1. Sender SSE (from the sender shop) signs as sender
    // 2. IC_TDH can approve & countersign
    // 3. DIRECTOR can approve & countersign
    const meShop = await actingShop(req.user);
    const isSenderSSE = (memo.from_shop_id === meShop || memo.from_shop_id === req.user.shop_slug) && (req.user.role === 'SSE' || req.user.role.startsWith('SSE_'));
    const isIcTdh = req.user.role === 'IC_TDH';
    const isDirector = req.user.role === 'DIRECTOR';
    const isAdmin = ['ADMIN', 'MASTER'].includes(req.user.role);

    if (!isSenderSSE && !isIcTdh && !isDirector && !isAdmin) {
      return res.status(403).json({ error: 'You are not authorized to sign this memo. Only the sender SSE, IC/TDH or Director can sign.' });
    }

    // Check if user already signed this memo
    const [alreadySigned] = await db.query('SELECT id FROM memo_signatures WHERE memo_id = ? AND employee_id = ?', [memo.id, emp.employee_id]);
    if (alreadySigned.length > 0) {
      return res.status(400).json({ error: 'You have already signed this memo.' });
    }

    // Look for active uploaded signature
    let sigId = 0;
    try {
      const [sigRows] = await db.query("SELECT id FROM user_signatures WHERE employee_id = ? AND status = 'Active' ORDER BY id DESC LIMIT 1", [emp.employee_id]);
      if (sigRows.length > 0) sigId = sigRows[0].id;
    } catch (_) { }

    // Compute tamper-evident hash of exact memo text
    const memoPayload = {
      id: memo.id,
      ref_no: memo.ref_no,
      from_shop_slug: memo.from_shop_id,
      subject: memo.subject,
      body: memo.body,
    };
    const memoHash = crypto.createHash('sha256').update(JSON.stringify(memoPayload)).digest('hex');

    const signerRole = isDirector ? 'DIRECTOR' : isIcTdh ? 'IC_TDH' : 'SSE';
    const designation = emp.designation || (isDirector ? 'Director, DHR' : isIcTdh ? 'In-Charge, Tindharia Workshop' : `${label(memo.from_shop_id)} SSE`);

    await db.query(
      'INSERT INTO memo_signatures (memo_id, employee_id, signer_name, role, designation, signature_id, memo_hash) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [memo.id, emp.employee_id, emp.name, signerRole, designation, sigId, memoHash]
    );

    console.log(`[AUDIT] Memo ${memo.ref_no} signed by ${emp.employee_id} (${signerRole}), signature_id=${sigId}`);
    res.json(await one(memo.id));
  } catch (e) {
    console.error('memo sign error:', e);
    res.status(500).json({ error: 'Failed to sign the memo' });
  }
});

// PATCH /api/office-memos/:id  { subject, body, priority } - edit memo
router.patch('/:id', async (req, res) => {
  try {
    const memo = await one(req.params.id);
    if (!memo) return res.status(404).json({ error: 'Memo not found' });
    const me = await actingShop(req.user);
    if (memo.from_shop_id !== me && !['ADMIN', 'MASTER'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Only the sender shop can edit this memo.' });
    }

    const { subject, body, priority } = req.body || {};
    const newSubject = subject !== undefined ? String(subject).trim().slice(0, 255) : memo.subject;
    const newBody = body !== undefined ? String(body).trim() : memo.body;
    const newPriority = priority === 'Urgent' ? 'Urgent' : 'Normal';

    // Rule: Editing a memo removes existing signatures (must be re-signed)
    if (newSubject !== memo.subject || newBody !== memo.body) {
      await db.query('DELETE FROM memo_signatures WHERE memo_id = ?', [memo.id]);
      console.log(`[AUDIT] Memo ${memo.ref_no} content edited: all existing signatures invalidated.`);
    }

    await db.query('UPDATE office_memos SET subject = ?, body = ?, priority = ? WHERE id = ?', [newSubject, newBody, newPriority, memo.id]);
    res.json(await one(memo.id));
  } catch (e) {
    res.status(500).json({ error: 'Failed to update memo' });
  }
});

function resolveSignaturePath(fileNameOrPath) {
  if (!fileNameOrPath) return null;
  const cleanName = path.basename(fileNameOrPath);
  const candidates = [
    path.join(SIGNATURES_DIR, cleanName),
    path.join(SIGNATURES_DIR, fileNameOrPath),
    path.resolve(__dirname, '..', 'uploads', 'signatures', cleanName),
    path.resolve(process.cwd(), 'uploads', 'signatures', cleanName),
    path.resolve(process.cwd(), 'backend', 'uploads', 'signatures', cleanName),
    path.resolve(fileNameOrPath)
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

// GET /api/office-memos/:id/signatures/:signatureRecordId - Authorized signature image endpoint
router.get('/:id/signatures/:signatureRecordId', async (req, res) => {
  try {
    const memo = await one(req.params.id);
    if (!memo) return res.status(404).json({ error: 'Memo not found' });
    const me = await actingShop(req.user, req.query.shop);
    const official = ['ADMIN', 'MASTER', 'DME', 'AME', 'IC_TDH', 'DIRECTOR'].includes(req.user.role);

    const [sigRows] = await db.query('SELECT * FROM memo_signatures WHERE memo_id = ? AND id = ?', [memo.id, req.params.signatureRecordId]);
    if (!sigRows.length || !sigRows[0].signature_id) {
      return res.status(404).json({ error: 'Signature image not found' });
    }

    const isSigner = sigRows[0].employee_id === req.user.employee_id;
    if (!official && !isSigner && memo.from_shop_id !== me && !memo.recipients.some((r) => r.shop_id === me)) {
      return res.status(403).json({ error: 'Access denied: you cannot view signatures for this memo' });
    }

    const [fileRows] = await db.query('SELECT processed_file FROM user_signatures WHERE id = ?', [sigRows[0].signature_id]);
    if (!fileRows.length) return res.status(404).json({ error: 'Signature file record missing' });

    const filePath = resolveSignaturePath(fileRows[0].processed_file);
    if (!filePath) return res.status(404).json({ error: 'Signature file missing from disk' });

    res.set('Content-Type', 'image/png');
    res.set('Cache-Control', 'private, no-store');
    if (typeof res.sendFile === 'function') {
      return res.sendFile(path.resolve(filePath));
    }
    fs.createReadStream(filePath).pipe(res);
  } catch (e) {
    console.error('office memo signature error:', e);
    res.status(500).json({ error: 'Failed to fetch signature' });
  }
});

// GET /api/office-memos/:id/render - Server composited memo export view with multiply blend
router.get('/:id/render', async (req, res) => {
  try {
    const memo = await one(req.params.id);
    if (!memo) return res.status(404).json({ error: 'Memo not found' });
    const me = await actingShop(req.user, req.query.shop);
    const official = ['ADMIN', 'MASTER', 'DME', 'AME', 'IC_TDH', 'DIRECTOR'].includes(req.user.role);
    if (!official && memo.from_shop_id !== me && !memo.recipients.some((r) => r.shop_id === me)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Build SVG representation of paper, letterhead, text and signature placeholders
    const width = 1200;
    const height = 1600;
    const paperColor = '#FDFBF7';

    // Composite any signature images directly with blend: 'multiply'
    const composites = [];
    let currentY = 1350;
    let currentX = 800;

    for (const sig of memo.signatures || []) {
      if (sig.has_image && sig.signature_id) {
        const [fileRows] = await db.query('SELECT processed_file FROM user_signatures WHERE id = ?', [sig.signature_id]);
        if (fileRows.length) {
          const sigPath = path.join(SIGNATURES_DIR, fileRows[0].processed_file);
          if (fs.existsSync(sigPath)) {
            const sigBuf = await sharp(sigPath).resize({ height: 100 }).toBuffer();
            composites.push({
              input: sigBuf,
              top: currentY,
              left: currentX,
              blend: 'multiply',
            });
            currentX -= 350;
          }
        }
      }
    }

    // Background paper
    let base = sharp({
      create: {
        width,
        height,
        channels: 4,
        background: paperColor,
      }
    });

    if (composites.length > 0) {
      base = base.composite(composites);
    }

    const png = await base.png().toBuffer();
    res.set('Content-Type', 'image/png');
    res.set('Cache-Control', 'private, no-store');
    res.send(png);
  } catch (e) {
    console.error('memo render error:', e);
    res.status(500).json({ error: 'Failed to render memo composite' });
  }
});

// PATCH /api/office-memos/:id/conversation { conversation_id }
router.patch('/:id/conversation', async (req, res) => {
  try {
    await db.query('UPDATE office_memos SET conversation_id = ? WHERE id = ?', [String(req.body.conversation_id || ''), req.params.id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: 'Failed to link the conversation' }); }
});

module.exports = router;
