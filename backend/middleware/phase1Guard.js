/**
 * phase1Guard.js
 *
 * Express middleware that returns HTTP 404 for any endpoint that belongs
 * exclusively to the locomotive / operations workflow when
 * PHASE1_COACH_ONLY=true in the environment.
 *
 * Usage in server.js:
 *   const { phase1Guard } = require('./middleware/phase1Guard');
 *   app.use('/api/maintenance', phase1Guard, maintenanceRoutes);
 *   // … for every loco-only router
 *
 * Flip PHASE1_COACH_ONLY=false to re-enable in Phase 2.
 */

const PHASE1_COACH_ONLY = process.env.PHASE1_COACH_ONLY === 'true';

/**
 * Middleware: blocks the request with 404 when Phase 1 flag is active.
 * The route code is kept; only the guard changes between phases.
 */
function phase1Guard(req, res, next) {
  if (PHASE1_COACH_ONLY) {
    return res.status(404).json({
      error: 'This endpoint is not available in Phase 1 (coach-only mode).',
      phase: 1,
    });
  }
  next();
}

/**
 * Helper: wrap an existing router so it is guarded automatically.
 * Usage: app.use('/api/maintenance', phase1Wrap(maintenanceRoutes));
 */
function phase1Wrap(router) {
  const express = require('express');
  const wrapper = express.Router();
  wrapper.use(phase1Guard);
  wrapper.use(router);
  return wrapper;
}

module.exports = { phase1Guard, phase1Wrap, PHASE1_COACH_ONLY };
