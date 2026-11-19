const express = require('express');
const router = express.Router();
const db = require('../config/db');

// GET /api/maintenance - Fetch all maintenance logs with optional filtering
router.get('/', async (req, res) => {
  try {
    let query = 'SELECT * FROM maintenance_logs WHERE 1=1';
    const params = [];

    if (req.query.coach_id) {
      query += ' AND coach_id = ?';
      params.push(req.query.coach_id);
    }

    if (req.query.status) {
      query += ' AND status = ?';
      params.push(req.query.status);
    }

    query += ' ORDER BY id DESC';

    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching maintenance logs:', error);
    res.status(500).json({ error: 'Failed to fetch maintenance logs' });
  }
});

// GET /api/maintenance/:id - Fetch one maintenance log by ID
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM maintenance_logs WHERE id = ?',
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Maintenance log not found' });
    }

    res.json(rows[0]);
  } catch (error) {
    console.error('Error fetching maintenance log:', error);
    res.status(500).json({ error: 'Failed to fetch maintenance log' });
  }
});

// POST /api/maintenance - Add a maintenance log
router.post('/', async (req, res) => {
  try {
    const { 
      coach_id, 
      description, 
      status = 'Pending', 
      cost = 0, 
      section = 'Carriage & Wagon', 
      priority = 'Medium', 
      remarks = null 
    } = req.body;

    if (!coach_id || !description) {
      return res.status(400).json({
        error: 'coach_id and description are required fields'
      });
    }

    if (isNaN(Number(coach_id))) {
      return res.status(400).json({
        error: 'coach_id must be a valid number'
      });
    }

    if (isNaN(Number(cost))) {
      return res.status(400).json({
        error: 'cost must be a valid number'
      });
    }

    const [result] = await db.query(
      `INSERT INTO maintenance_logs 
        (coach_id, section, description, status, priority, cost, remarks) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [coach_id, section, description, status, priority, Number(cost), remarks]
    );

    res.status(201).json({
      message: 'Maintenance log added successfully',
      logId: result.insertId
    });
  } catch (error) {
    console.error('Error adding maintenance log:', error);
    if (error.code === 'ER_NO_REFERENCED_ROW_2' || error.code === 'ER_NO_REFERENCED_ROW') {
      return res.status(404).json({
        error: 'Referenced coach_id does not exist'
      });
    }
    res.status(500).json({ error: 'Failed to add maintenance log' });
  }
});

// PUT /api/maintenance/:id - Update a maintenance log
router.put('/:id', async (req, res) => {
  try {
    const { description, status, cost, section, priority, remarks } = req.body;

    if (!description && !status && cost === undefined && !section && !priority && remarks === undefined) {
      return res.status(400).json({
        error: 'At least one field is required to update'
      });
    }

    const [existing] = await db.query(
      'SELECT * FROM maintenance_logs WHERE id = ?',
      [req.params.id]
    );

    if (existing.length === 0) {
      return res.status(404).json({ error: 'Maintenance log not found' });
    }

    const updatedDescription = description !== undefined ? description : existing[0].description;
    const updatedStatus = status !== undefined ? status : existing[0].status;
    const updatedCost = cost !== undefined ? Number(cost) : existing[0].cost;
    const updatedSection = section !== undefined ? section : existing[0].section;
    const updatedPriority = priority !== undefined ? priority : existing[0].priority;
    const updatedRemarks = remarks !== undefined ? remarks : existing[0].remarks;

    await db.query(
      `UPDATE maintenance_logs 
       SET description = ?, status = ?, cost = ?, section = ?, priority = ?, remarks = ? 
       WHERE id = ?`,
      [updatedDescription, updatedStatus, updatedCost, updatedSection, updatedPriority, updatedRemarks, req.params.id]
    );

    res.json({ message: 'Maintenance log updated successfully' });
  } catch (error) {
    console.error('Error updating maintenance log:', error);
    res.status(500).json({ error: 'Failed to update maintenance log' });
  }
});

// DELETE /api/maintenance/:id - Delete a maintenance log
router.delete('/:id', async (req, res) => {
  try {
    const [result] = await db.query(
      'DELETE FROM maintenance_logs WHERE id = ?',
      [req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Maintenance log not found' });
    }

    res.json({ message: 'Maintenance log deleted successfully' });
  } catch (error) {
    console.error('Error deleting maintenance log:', error);
    res.status(500).json({ error: 'Failed to delete maintenance log' });
  }
});

module.exports = router;