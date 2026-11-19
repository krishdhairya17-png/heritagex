const express = require('express');
const router = express.Router();
const db = require('../config/db');


router.get('/templates', async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id, category, component, check_point, standard_criteria, display_order FROM poh_checklist_templates ORDER BY display_order ASC'
    );

    const grouped = {};
    for (const item of rows) {
      if (!grouped[item.category]) {
        grouped[item.category] = [];
      }
      grouped[item.category].push({
        template_id: item.id,
        component: item.component,
        check_point: item.check_point,
        standard_criteria: item.standard_criteria,
        options: ['Pass', 'Fail', 'N/A']
      });
    }

    res.json({
      total_items: rows.length,
      categories: grouped,
      items: rows
    });
  } catch (error) {
    console.error('Error fetching POH checklist templates:', error);
    res.status(500).json({ error: 'Failed to fetch checklist templates' });
  }
});


router.get('/inspections', async (req, res) => {
  try {
    let query = `
      SELECT 
        pi.id,
        pi.coach_id,
        c.coach_number,
        c.coach_type,
        pi.inspector_id,
        e.name AS inspector_name,
        e.employee_id AS inspector_employee_id,
        pi.inspection_type,
        pi.workshop_bay,
        pi.status,
        pi.overall_verdict,
        pi.inspection_date,
        pi.created_at,
        (SELECT COUNT(*) FROM poh_defects pd WHERE pd.inspection_id = pi.id) AS defect_count
      FROM poh_inspections pi
      JOIN coaches c ON pi.coach_id = c.id
      LEFT JOIN employees e ON pi.inspector_id = e.id
      WHERE 1=1
    `;
    const params = [];

    if (req.query.coach_id) {
      query += ' AND pi.coach_id = ?';
      params.push(req.query.coach_id);
    }

    if (req.query.verdict) {
      query += ' AND pi.overall_verdict = ?';
      params.push(req.query.verdict);
    }

    if (req.query.status) {
      query += ' AND pi.status = ?';
      params.push(req.query.status);
    }

    query += ' ORDER BY pi.id DESC';

    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching POH inspections:', error);
    res.status(500).json({ error: 'Failed to fetch POH inspections' });
  }
});


router.get('/inspections/:id', async (req, res) => {
  try {
    const inspectionId = req.params.id;

    
    const [headerRows] = await db.query(
      `SELECT 
        pi.id,
        pi.coach_id,
        c.coach_number,
        c.coach_type,
        c.built_year,
        pi.inspector_id,
        e.name AS inspector_name,
        e.employee_id AS inspector_employee_id,
        e.section AS inspector_section,
        pi.inspection_type,
        pi.workshop_bay,
        pi.status,
        pi.overall_verdict,
        pi.inspection_date,
        pi.created_at,
        pi.updated_at
      FROM poh_inspections pi
      JOIN coaches c ON pi.coach_id = c.id
      LEFT JOIN employees e ON pi.inspector_id = e.id
      WHERE pi.id = ?`,
      [inspectionId]
    );

    if (headerRows.length === 0) {
      return res.status(404).json({ error: 'POH inspection not found' });
    }

   
    const [checklistRows] = await db.query(
      'SELECT id, template_id, component, status, remarks FROM poh_checklist_items WHERE inspection_id = ? ORDER BY id ASC',
      [inspectionId]
    );


    const [defectRows] = await db.query(
      'SELECT id, component, defect_description, severity, photo_url, corrective_action, status, created_at FROM poh_defects WHERE inspection_id = ? ORDER BY id ASC',
      [inspectionId]
    );

    res.json({
      inspection: headerRows[0],
      checklist_results: checklistRows,
      defects: defectRows,
      summary: {
        total_checks: checklistRows.length,
        passed: checklistRows.filter((item) => item.status === 'Pass').length,
        failed: checklistRows.filter((item) => item.status === 'Fail').length,
        na: checklistRows.filter((item) => item.status === 'N/A').length,
        total_defects: defectRows.length,
        critical_defects: defectRows.filter((d) => d.severity === 'Critical').length
      }
    });
  } catch (error) {
    console.error('Error fetching inspection report:', error);
    res.status(500).json({ error: 'Failed to fetch inspection details' });
  }
});


router.post('/inspections', async (req, res) => {
  const connection = await db.getConnection();
  try {
    const {
      coach_id,
      inspection_type = 'POH',
      workshop_bay,
      inspection_date = new Date().toISOString().slice(0, 10),
      overall_verdict = 'Under Inspection',
      status = 'Submitted',
      checklist_results = [],
      defects = []
    } = req.body;

    if (!coach_id || !workshop_bay) {
      return res.status(400).json({
        error: 'coach_id and workshop_bay are required fields'
      });
    }

    // Verify coach exists
    const [coachRows] = await connection.query('SELECT id, coach_number FROM coaches WHERE id = ?', [coach_id]);
    if (coachRows.length === 0) {
      return res.status(404).json({ error: 'Coach not found' });
    }

    // Determine inspector_id
    let inspectorId = req.body.inspector_id;
    if (!inspectorId) {
      const [empRows] = await connection.query('SELECT id FROM employees ORDER BY id ASC LIMIT 1');
      inspectorId = empRows.length > 0 ? empRows[0].id : null;
    }

    if (!inspectorId) {
      return res.status(400).json({ error: 'No employee record found to assign as inspector. Please register an employee first.' });
    }

    // Verify inspector exists
    const [empCheck] = await connection.query('SELECT id FROM employees WHERE id = ?', [inspectorId]);
    if (empCheck.length === 0) {
      return res.status(404).json({ error: `Inspector employee with ID ${inspectorId} not found` });
    }

    await connection.beginTransaction();

    // 1. Insert Inspection Header
    const [insertResult] = await connection.query(
      `INSERT INTO poh_inspections 
        (coach_id, inspector_id, inspection_type, workshop_bay, status, overall_verdict, inspection_date)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [coach_id, inspectorId, inspection_type, workshop_bay, status, overall_verdict, inspection_date]
    );

    const inspectionId = insertResult.insertId;

    // 2. Insert Checklist Results (if provided)
    const validChecklist = Array.isArray(checklist_results) ? checklist_results : [];
    if (validChecklist.length > 0) {
      const checklistValues = validChecklist.map((item) => [
        inspectionId,
        item.template_id || null,
        item.component || 'General Component',
        item.status || 'Pass',
        item.remarks || null
      ]);

      await Promise.all(checklistValues.map((values) => connection.query(
        `INSERT INTO poh_checklist_items
          (inspection_id, template_id, component, status, remarks)
         VALUES (?, ?, ?, ?, ?)`,
        values
      )));
    }

    // 3. Insert Defects (if any)
    const validDefects = Array.isArray(defects) ? defects : [];
    if (validDefects.length > 0) {
      const defectValues = validDefects.map((defect) => [
        inspectionId,
        defect.component || 'General Component',
        defect.defect_description || 'Unspecified defect',
        defect.severity || 'Major',
        defect.photo_url || null,
        defect.corrective_action || null,
        'Identified'
      ]);

      await Promise.all(defectValues.map((values) => connection.query(
        `INSERT INTO poh_defects
          (inspection_id, component, defect_description, severity, photo_url, corrective_action, status)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        values
      )));
    }

    await connection.commit();

    res.status(201).json({
      message: 'POH inspection created successfully',
      inspectionId,
      coach_number: coachRows[0].coach_number,
      overall_verdict,
      status,
      items_checked: validChecklist.length,
      defects_logged: validDefects.length
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error creating POH inspection:', error);
    res.status(500).json({ error: 'Failed to create POH inspection' });
  } finally {
    connection.release();
  }
});


router.patch('/inspections/:id', async (req, res) => {
  try {
    const { status, overall_verdict, workshop_bay } = req.body;

    const [existing] = await db.query(
      'SELECT id, status, overall_verdict, workshop_bay FROM poh_inspections WHERE id = ?',
      [req.params.id]
    );

    if (existing.length === 0) {
      return res.status(404).json({ error: 'POH inspection not found' });
    }

    const updatedStatus = status || existing[0].status;
    const updatedVerdict = overall_verdict || existing[0].overall_verdict;
    const updatedBay = workshop_bay || existing[0].workshop_bay;

    await db.query(
      'UPDATE poh_inspections SET status = ?, overall_verdict = ?, workshop_bay = ? WHERE id = ?',
      [updatedStatus, updatedVerdict, updatedBay, req.params.id]
    );

    res.json({
      message: 'POH inspection updated successfully',
      inspectionId: req.params.id,
      status: updatedStatus,
      overall_verdict: updatedVerdict
    });
  } catch (error) {
    console.error('Error updating POH inspection:', error);
    res.status(500).json({ error: 'Failed to update POH inspection' });
  }
});

/**
 * POST /api/poh/inspections/:id/defects
 * Add a defect to an existing inspection
 */
router.post('/inspections/:id/defects', async (req, res) => {
  try {
    const { component, defect_description, severity = 'Major', photo_url, corrective_action } = req.body;

    if (!component || !defect_description) {
      return res.status(400).json({
        error: 'component and defect_description are required'
      });
    }

    const [existing] = await db.query(
      'SELECT id FROM poh_inspections WHERE id = ?',
      [req.params.id]
    );

    if (existing.length === 0) {
      return res.status(404).json({ error: 'POH inspection not found' });
    }

    const [result] = await db.query(
      `INSERT INTO poh_defects 
        (inspection_id, component, defect_description, severity, photo_url, corrective_action, status)
       VALUES (?, ?, ?, ?, ?, ?, 'Identified')`,
      [req.params.id, component, defect_description, severity, photo_url || null, corrective_action || null]
    );

    res.status(201).json({
      message: 'Defect logged successfully',
      defectId: result.insertId,
      inspectionId: req.params.id
    });
  } catch (error) {
    console.error('Error logging defect:', error);
    res.status(500).json({ error: 'Failed to log defect' });
  }
});


router.get('/coaches/:coach_id/history', async (req, res) => {
  try {
    const coachId = req.params.coach_id;

    const [rows] = await db.query(
      `SELECT 
        pi.id AS inspection_id,
        pi.inspection_type,
        pi.inspection_date,
        pi.workshop_bay,
        pi.status,
        pi.overall_verdict,
        e.name AS inspector_name,
        (SELECT COUNT(*) FROM poh_defects pd WHERE pd.inspection_id = pi.id) AS defect_count
       FROM poh_inspections pi
       LEFT JOIN employees e ON pi.inspector_id = e.id
       WHERE pi.coach_id = ?
       ORDER BY pi.inspection_date DESC, pi.id DESC`,
      [coachId]
    );

    res.json(rows);
  } catch (error) {
    console.error('Error fetching coach POH history:', error);
    res.status(500).json({ error: 'Failed to fetch coach POH history' });
  }
});

module.exports = router;
