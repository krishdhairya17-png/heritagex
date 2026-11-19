const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { verifyToken } = require('../middleware/authMiddleware');
const { shopBySlug } = require('../config/shops');
const { notifyShops } = require('../lib/notify');
const { actingShop } = require('../lib/actor');

router.use(verifyToken);
const STATUSES = ['Requested', 'Awaiting stores', 'Allocated', 'Issued', 'Consumed'];
const shape = (r) => ({ id: r.id, shop: r.shop_slug, item: r.item, qty: r.qty, unit: r.unit, coach: r.coach || '', status: r.status, requestedBy: r.requested_by, requestedAt: r.requested_at });

// A shop sees and edits its own materials; Stores (admin-stores) and officials can work on any shop's.
async function scope(req, asked) {
  const own = await actingShop(req.user);
  const wide = own === 'admin-stores' || ['ADMIN', 'DME', 'AME', 'IC_TDH'].includes(req.user.role);
  return { own, shop: asked && (wide || asked === own) ? asked : own };
}

router.get('/', async (req, res) => {
  try {
    const { shop } = await scope(req, req.query.shop);
    const [rows] = await db.query('SELECT * FROM shop_materials WHERE shop_slug = ? ORDER BY id DESC', [shop]);
    res.json(rows.map(shape));
  } catch (e) { console.error('materials list:', e); res.status(500).json({ error: 'Failed to load materials' }); }
});

router.post('/', async (req, res) => {
  try {
    const { shop, own } = await scope(req, req.body.shop);
    const b = req.body || {};
    if (!shopBySlug(shop)) return res.status(400).json({ error: 'Unknown shop' });
    if (!String(b.item || '').trim()) return res.status(400).json({ error: 'item is required' });
    const status = STATUSES.includes(b.status) ? b.status : 'Requested';
    const [r] = await db.query('INSERT INTO shop_materials (shop_slug, item, qty, unit, coach, status, requested_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [shop, String(b.item).trim().slice(0, 255), Math.max(1, parseInt(b.qty, 10) || 1), String(b.unit || 'pcs').slice(0, 20), b.coach ? String(b.coach).slice(0, 40) : null, status, req.user.name]);
    if (shop !== 'admin-stores') await notifyShops(db, ['admin-stores'], { type: 'material', title: `${shopBySlug(shop).name} requested material`, body: `${b.qty || 1} ${b.unit || 'pcs'} ${b.item}${b.coach ? ` for ${b.coach}` : ''}`, metadata: { fromShopId: shop } }, own, req.user.id);
    const [rows] = await db.query('SELECT * FROM shop_materials WHERE id = ?', [r.insertId]);
    res.status(201).json(shape(rows[0]));
  } catch (e) { console.error('materials create:', e); res.status(500).json({ error: 'Failed to save the material request' }); }
});

async function load(req, res) {
  const [rows] = await db.query('SELECT * FROM shop_materials WHERE id = ?', [req.params.id]);
  if (!rows.length) { res.status(404).json({ error: 'Material not found' }); return null; }
  const { shop } = await scope(req, rows[0].shop_slug);
  if (shop !== rows[0].shop_slug) { res.status(403).json({ error: 'This material belongs to another shop' }); return null; }
  return rows[0];
}

router.patch('/:id', async (req, res) => {
  try {
    const row = await load(req, res); if (!row) return;
    if (!STATUSES.includes(req.body.status)) return res.status(400).json({ error: `status must be one of ${STATUSES.join(', ')}` });
    await db.query('UPDATE shop_materials SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [req.body.status, row.id]);
    res.json({ ...shape(row), status: req.body.status });
  } catch (e) { res.status(500).json({ error: 'Failed to update the material' }); }
});

router.delete('/:id', async (req, res) => {
  try {
    const row = await load(req, res); if (!row) return;
    await db.query('DELETE FROM shop_materials WHERE id = ?', [row.id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: 'Failed to delete the material' }); }
});

module.exports = router;
