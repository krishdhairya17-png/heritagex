const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { verifyToken } = require('../middleware/authMiddleware');

router.use(verifyToken);

// GET /api/defects?coach_id=&shop=&status=open|rectified|all
router.get('/', async (req, res) => {
  try {
    let sql = `SELECT d.*, c.coach_number, m.status AS memo_status
               FROM coach_defects d JOIN coaches c ON d.coach_id = c.id LEFT JOIN inter_shop_memos m ON d.memo_id = m.id WHERE 1 = 1`;
    const params = [];
    if (req.query.coach_id) { sql += ' AND d.coach_id = ?'; params.push(req.query.coach_id); }
    if (req.query.shop) { sql += ' AND d.assigned_shop_slug = ?'; params.push(req.query.shop); }
    if (req.query.raised_by_shop) { sql += ' AND d.raised_shop_slug = ?'; params.push(req.query.raised_by_shop); }
    const status = req.query.status || 'all';
    if (status === 'open') sql += " AND d.status <> 'Rectified'";
    else if (status === 'rectified') sql += " AND d.status = 'Rectified'";
    sql += ' ORDER BY d.id DESC LIMIT 500';
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (error) {
    console.error('Error listing defects:', error);
    res.status(500).json({ error: 'Failed to list defects' });
  }
});

module.exports = router;
