const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/authMiddleware');
const { requireSection } = require('../middleware/sectionMiddleware');

// Every operations endpoint enforces verifyToken and requireSection('operations')
router.use(verifyToken, requireSection('operations'));

router.get('/dashboard', (req, res) => {
  res.json({
    kpis: {
      totalLocomotives: 21,
      steamFleet: 12,
      dieselFleet: 9,
      fleetHealth: 84,
      inspectionsToday: 6,
      maintenanceDue: 5,
      activeAlerts: 5,
    },
    status: 'nominal',
  });
});

router.get('/fleet', (req, res) => {
  res.json({
    locomotives: [
      { id: '778', name: 'Mountaineer', type: 'Steam', class: 'B-Class 0-4-0ST', status: 'IN_SERVICE', health: 92 },
      { id: '779', name: 'Sherpa', type: 'Steam', class: 'B-Class 0-4-0ST', status: 'IN_SERVICE', health: 88 },
      { id: '780', name: 'Himalayan Bird', type: 'Steam', class: 'B-Class 0-4-0ST', status: 'MAINTENANCE', health: 74 },
      { id: '601', name: 'Kanchenjunga Express', type: 'Diesel', class: 'NDM-6', status: 'IN_SERVICE', health: 95 },
      { id: '602', name: 'Teesta Runner', type: 'Diesel', class: 'NDM-6', status: 'IN_SERVICE', health: 91 },
    ],
  });
});

router.get('/inspections', (req, res) => {
  res.json({
    recent: [
      { id: 'INS-2026-001', locoId: '778', inspector: 'R. Chettri', status: 'PASS', date: '2026-11-04' },
      { id: 'INS-2026-002', locoId: '601', inspector: 'S. K. Mukherjee', status: 'PASS', date: '2026-11-04' },
      { id: 'INS-2026-003', locoId: '780', inspector: 'M. Gurung', status: 'OBSERVE', date: '2026-11-03' },
    ],
  });
});

router.get('/ai-diagnosis', (req, res) => {
  res.json({
    alerts: [
      { id: 'ALT-1', severity: 'warning', locoId: '780', component: 'Boiler Pressure Relief Valve', recommendation: 'Calibrate during next weekly inspection' },
      { id: 'ALT-2', severity: 'critical', locoId: '782', component: 'Injector Steam Valve', recommendation: 'Immediate overhaul required' },
    ],
  });
});

router.get('/live', (req, res) => {
  res.json({
    activeTracking: [
      { locoId: '778', location: 'Ghum - Darjeeling Section', speedKmH: 18, boilerPsi: 160, status: 'RUNNING' },
      { locoId: '601', location: 'Kurseong - Tindharia Section', speedKmH: 22, engineTempC: 84, status: 'RUNNING' },
    ],
  });
});

router.get('/reports', (req, res) => {
  res.json({
    reports: [
      { id: 'REP-01', title: 'Monthly Fleet Availability Report', date: '2026-10-31', author: 'DME Office' },
      { id: 'REP-02', title: 'Coal Consumption and Thermal Efficiency', date: '2026-10-25', author: 'Chief Mechanical' },
    ],
  });
});

router.get('/analytics', (req, res) => {
  res.json({
    trends: [
      { month: 'Jun', steamAvailability: 83, dieselAvailability: 92 },
      { month: 'Jul', steamAvailability: 81, dieselAvailability: 90 },
      { month: 'Aug', steamAvailability: 86, dieselAvailability: 94 },
      { month: 'Sep', steamAvailability: 84, dieselAvailability: 91 },
      { month: 'Oct', steamAvailability: 88, dieselAvailability: 95 },
    ],
  });
});

module.exports = router;

