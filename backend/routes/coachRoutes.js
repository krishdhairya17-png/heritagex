
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { verifyToken } = require('../middleware/authMiddleware');

// GET /api/coaches
// Fetch all coaches, with optional filters (e.g. checkbox for is_heritage, status, coach_type, etc.)
router.get('/', async (req, res) => {
  try {
    let query = 'SELECT * FROM coaches WHERE 1=1';
    const params = [];

    // Filter by is_heritage (e.g. checkbox: is_heritage=1, is_heritage=true, is_heritage=0)
    if (req.query.is_heritage !== undefined && req.query.is_heritage !== '') {
      const val = String(req.query.is_heritage).toLowerCase();
      if (val === '1' || val === 'true') {
        query += ' AND is_heritage = 1';
      } else if (val === '0' || val === 'false') {
        query += ' AND is_heritage = 0';
      }
    }

    // Filter by status (single or comma-separated, e.g. status=ACTIVE,STATIC_RESTAURANT_DJ)
    if (req.query.status) {
      const statuses = req.query.status.split(',').map(s => s.trim()).filter(Boolean);
      if (statuses.length === 1) {
        query += ' AND status = ?';
        params.push(statuses[0]);
      } else if (statuses.length > 1) {
        query += ` AND status IN (${statuses.map(() => '?').join(', ')})`;
        params.push(...statuses);
      }
    }

    // Filter by coach_type (single or comma-separated, e.g. coach_type=FCZ,SR)
    if (req.query.coach_type) {
      const types = req.query.coach_type.split(',').map(t => t.trim()).filter(Boolean);
      if (types.length === 1) {
        query += ' AND coach_type = ?';
        params.push(types[0]);
      } else if (types.length > 1) {
        query += ` AND coach_type IN (${types.map(() => '?').join(', ')})`;
        params.push(...types);
      }
    }

    // Filter by brake_type (single or comma-separated)
    if (req.query.brake_type) {
      const brakes = req.query.brake_type.split(',').map(b => b.trim()).filter(Boolean);
      if (brakes.length === 1) {
        query += ' AND brake_type = ?';
        params.push(brakes[0]);
      } else if (brakes.length > 1) {
        query += ` AND brake_type IN (${brakes.map(() => '?').join(', ')})`;
        params.push(...brakes);
      }
    }

    // Filter by bearing_type (single or comma-separated)
    if (req.query.bearing_type) {
      const bearings = req.query.bearing_type.split(',').map(b => b.trim()).filter(Boolean);
      if (bearings.length === 1) {
        query += ' AND bearing_type = ?';
        params.push(bearings[0]);
      } else if (bearings.length > 1) {
        query += ` AND bearing_type IN (${bearings.map(() => '?').join(', ')})`;
        params.push(...bearings);
      }
    }

    // Filter by built_at (single or comma-separated, e.g. built_at=GKP,KWV)
    if (req.query.built_at) {
      const places = req.query.built_at.split(',').map(p => p.trim()).filter(Boolean);
      if (places.length === 1) {
        query += ' AND built_at = ?';
        params.push(places[0]);
      } else if (places.length > 1) {
        query += ` AND built_at IN (${places.map(() => '?').join(', ')})`;
        params.push(...places);
      }
    }

    // Filter by built_year
    if (req.query.built_year) {
      query += ' AND built_year = ?';
      params.push(req.query.built_year);
    }

    // Filter by current_section
    if (req.query.section || req.query.current_section) {
      query += ' AND current_section = ?';
      params.push(req.query.section || req.query.current_section);
    }

    // General search keyword (matches number, type, notes, or workshop)
    if (req.query.q || req.query.search) {
      const term = `%${(req.query.q || req.query.search).trim()}%`;
      query += ' AND (coach_number LIKE ? OR coach_type LIKE ? OR notes LIKE ? OR built_at LIKE ?)';
      params.push(term, term, term, term);
    }

    query += ' ORDER BY id ASC';

    const [rows] = await db.query(query, params);

    res.json(rows);
  } catch (error) {
    console.error('Error fetching coaches:', error);
    res.status(500).json({
      error: 'Failed to fetch coaches'
    });
  }
});


// GET /api/coaches/availability
// Fetch fleet availability
router.get('/availability', async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM v_fleet_availability'
    );

    res.json(rows);
  } catch (error) {
    console.error('Error fetching fleet availability:', error);
    res.status(500).json({
      error: 'Failed to fetch fleet availability'
    });
  }
});


// GET /api/coaches/:id/maintenance
// Fetch one coach and its maintenance history
router.get('/:id/maintenance', async (req, res) => {
  try {
    const coachId = req.params.id;

    const [coachRows] = await db.query(
      'SELECT * FROM coaches WHERE id = ?',
      [coachId]
    );

    if (coachRows.length === 0) {
      return res.status(404).json({
        error: 'Coach not found'
      });
    }

    const [maintenanceRows] = await db.query(
      'SELECT * FROM maintenance_logs WHERE coach_id = ?',
      [coachId]
    );

    res.json({
      coach: coachRows[0],
      maintenance_history: maintenanceRows
    });
  } catch (error) {
    console.error('Error fetching coach maintenance details:', error);
    res.status(500).json({
      error: 'Failed to fetch coach maintenance details'
    });
  }
});


// GET /api/coaches/:id
// Fetch one coach by ID
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM coaches WHERE id = ?',
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        error: 'Coach not found'
      });
    }

    res.json(rows[0]);
  } catch (error) {
    console.error('Error fetching coach:', error);
    res.status(500).json({
      error: 'Failed to fetch coach'
    });
  }
});


// POST /api/coaches
// Add a coach
router.post('/', verifyToken, async (req, res) => {
  try {
    const {
      coach_number,
      coach_type,
      built_year,
      built_at,
      brake_type,
      bearing_type,
      seating_capacity,
      is_heritage,
      status,
      notes,
      current_section
    } = req.body;

    if (!coach_number || !coach_type || built_year == null) {
      return res.status(400).json({
        error: 'coach_number, coach_type and built_year are required'
      });
    }

    const year = Number(built_year);
    if (isNaN(year) || year < 1800 || year > new Date().getFullYear() + 1) {
      return res.status(400).json({
        error: 'built_year must be a valid 4-digit year'
      });
    }

    const heritageVal = is_heritage === undefined ? 1 : (is_heritage === true || is_heritage === 1 || is_heritage === '1' ? 1 : 0);
    const opStatus = status || 'ACTIVE';
    const section = current_section || 'Carriage & Wagon';

    const [result] = await db.query(
      `INSERT INTO coaches
       (coach_number, coach_type, built_year, built_at, brake_type, bearing_type, seating_capacity, is_heritage, status, notes, current_section)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        coach_number,
        coach_type,
        year,
        built_at || null,
        brake_type || null,
        bearing_type || null,
        seating_capacity != null ? Number(seating_capacity) : null,
        heritageVal,
        opStatus,
        notes || null,
        section
      ]
    );

    res.status(201).json({
      message: 'Coach added successfully',
      coachId: result.insertId
    });
  } catch (error) {
    console.error('Error adding coach:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'Coach with this coach_number already exists'
      });
    }
    res.status(500).json({
      error: 'Failed to add coach'
    });
  }
});


// PUT /api/coaches/:id
// Update a coach
router.put('/:id', verifyToken, async (req, res) => {
  try {
    const {
      coach_number,
      coach_type,
      built_year,
      built_at,
      brake_type,
      bearing_type,
      seating_capacity,
      is_heritage,
      status,
      notes,
      current_section
    } = req.body;

    if (!coach_number || !coach_type || built_year == null) {
      return res.status(400).json({
        error: 'coach_number, coach_type and built_year are required'
      });
    }

    const year = Number(built_year);
    if (isNaN(year) || year < 1800 || year > new Date().getFullYear() + 1) {
      return res.status(400).json({
        error: 'built_year must be a valid 4-digit year'
      });
    }

    const [existing] = await db.query(
      'SELECT id FROM coaches WHERE id = ?',
      [req.params.id]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        error: 'Coach not found'
      });
    }

    const heritageVal = is_heritage === undefined ? 1 : (is_heritage === true || is_heritage === 1 || is_heritage === '1' ? 1 : 0);

    await db.query(
      `UPDATE coaches
       SET coach_number = ?, coach_type = ?, built_year = ?, built_at = ?,
           brake_type = ?, bearing_type = ?, seating_capacity = ?, is_heritage = ?,
           status = ?, notes = ?, current_section = ?
       WHERE id = ?`,
      [
        coach_number,
        coach_type,
        year,
        built_at !== undefined ? built_at : null,
        brake_type !== undefined ? brake_type : null,
        bearing_type !== undefined ? bearing_type : null,
        seating_capacity !== undefined && seating_capacity !== null ? Number(seating_capacity) : null,
        heritageVal,
        status || 'ACTIVE',
        notes !== undefined ? notes : null,
        current_section || 'Carriage & Wagon',
        req.params.id
      ]
    );

    res.json({
      message: 'Coach updated successfully'
    });
  } catch (error) {
    console.error('Error updating coach:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'Coach with this coach_number already exists'
      });
    }
    res.status(500).json({
      error: 'Failed to update coach'
    });
  }
});



router.delete('/:id', verifyToken, async (req, res) => {
  try {
    const [result] = await db.query(
      'DELETE FROM coaches WHERE id = ?',
      [req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        error: 'Coach not found'
      });
    }

    res.json({
      message: 'Coach deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting coach:', error);
    if (error.code === 'ER_ROW_IS_REFERENCED_2' || error.code === 'ER_ROW_IS_REFERENCED') {
      return res.status(409).json({
        error: 'Cannot delete coach because related maintenance records exist'
      });
    }
    res.status(500).json({
      error: 'Failed to delete coach'
    });
  }
});

module.exports = router;
