const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/authMiddleware');
const { SHOPS, defectShops } = require('../config/shops');
const { SCHEDULES, ORDER } = require('../config/schedules');
const { SCHEDULE_ROLES } = require('../config/permissions');
const { FLOW } = require('../config/visitFlow');

router.use(verifyToken);

// GET /api/directory/shops?defects=1 - shop list (defects=1 limits it to shops that can rectify defects)
router.get('/shops', (req, res) => {
  const list = req.query.defects ? defectShops() : SHOPS;
  res.json(list.map(({ slug, code, name, kind }) => ({ slug, code, name, kind })));
});

// GET /api/directory/schedules - the manual's schedules and who may record each
router.get('/schedules', (req, res) => {
  res.json({ order: ORDER, schedules: ORDER.map((id) => ({ ...SCHEDULES[id], roles: SCHEDULE_ROLES[id] })), visit_flow: FLOW });
});

module.exports = router;
