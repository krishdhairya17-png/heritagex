const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { verifyToken } = require('../middleware/authMiddleware');
const { shopBySlug } = require('../config/shops');
const { notifyShops } = require('../lib/notify');
const { actingShop } = require('../lib/actor');
const { parseJson } = require('../lib/helpers');

router.use(verifyToken);
const shape = (r) => { const meta = parseJson(r.metadata, {}); return { conversation_id: meta.conversationId || null, message_id: meta.messageId || null, id: r.id, recipient_shop_id: r.recipient_shop_slug, type: r.type, title: r.title, body: r.body || '', metadata: meta, is_read: !!r.is_read, created_at: r.created_at }; };

// GET /api/notifications?shop=&limit=  - the bell list of the caller's shop
router.get('/', async (req, res) => {
  try {
    const shop = await actingShop(req.user, req.query.shop);
    const [rows] = await db.query('SELECT * FROM notifications WHERE recipient_shop_slug = ? ORDER BY id DESC LIMIT ?', [shop, Math.min(Number(req.query.limit) || 50, 200)]);
    const [cnt] = await db.query('SELECT COUNT(*) AS n FROM notifications WHERE recipient_shop_slug = ? AND is_read = 0', [shop]);
    res.json({ shop, unread: Number(cnt[0].n), notifications: rows.map(shape) });
  } catch (e) { console.error('notifications list:', e); res.status(500).json({ error: 'Failed to load notifications' }); }
});

// POST /api/notifications  { recipients: [shop slugs], type, title, body, metadata }
router.post('/', async (req, res) => {
  try {
    const { recipients, type, title, body, metadata } = req.body || {};
    if (!Array.isArray(recipients) || !recipients.length || !type || !title) return res.status(400).json({ error: 'recipients, type and title are required' });
    const bad = recipients.find((s) => !shopBySlug(s));
    if (bad) return res.status(400).json({ error: `Unknown shop "${bad}"` });
    const from = await actingShop(req.user);
    const n = await notifyShops(db, recipients, { type, title, body, metadata }, from, req.user.id);
    res.status(201).json({ created: n });
  } catch (e) { console.error('notifications create:', e); res.status(500).json({ error: 'Failed to create notifications' }); }
});

// POST /api/notifications/read-all
router.post('/read-all', async (req, res) => {
  try {
    const shop = await actingShop(req.user, req.body && req.body.shop);
    await db.query('UPDATE notifications SET is_read = 1 WHERE recipient_shop_slug = ?', [shop]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: 'Failed to mark notifications read' }); }
});

// PATCH /api/notifications/:id/read
router.patch('/:id/read', async (req, res) => {
  try {
    const shop = await actingShop(req.user, req.body && req.body.shop);
    const [r] = await db.query('UPDATE notifications SET is_read = 1 WHERE id = ? AND recipient_shop_slug = ?', [req.params.id, shop]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Notification not found for your shop' });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: 'Failed to mark notification read' }); }
});

module.exports = router;
