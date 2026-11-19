const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { verifyToken } = require('../middleware/authMiddleware');


router.use(verifyToken);


router.get('/dashboard', async (req, res) => {
  try {
    const userSection = req.user.section;
    const sseName = req.user.name;
    const employeeId = req.user.employee_id;

    const [sectionCoaches] = await db.query(
      `SELECT c.*,
        CASE 
          WHEN EXISTS (
            SELECT 1 FROM maintenance_logs m 
            WHERE m.coach_id = c.id AND m.status IN ('Pending', 'In Progress', 'Under Inspection')
          ) THEN 'Under Maintenance'
          ELSE 'Available'
        END AS current_status
       FROM coaches c
       WHERE c.current_section = ?
       ORDER BY c.coach_number ASC`,
      [userSection]
    );

    const [workOrders] = await db.query(
      `SELECT 
        m.id,
        m.coach_id,
        c.coach_number,
        c.coach_type,
        m.description,
        m.status,
        m.priority,
        m.cost,
        m.remarks,
        m.created_at,
        m.updated_at
       FROM maintenance_logs m
       JOIN coaches c ON m.coach_id = c.id
       WHERE m.section = ?
       ORDER BY 
         CASE m.priority
           WHEN 'Critical' THEN 1
           WHEN 'High' THEN 2
           WHEN 'Medium' THEN 3
           WHEN 'Low' THEN 4
           ELSE 5
         END,
         m.id DESC`,
      [userSection]
    );

    // Fetch staff / technicians working in this SSE's shops & section
    const [staff] = await db.query(
      `SELECT w.*, c.coach_number AS assigned_coach_number
       FROM coach_shop_workers w
       LEFT JOIN coaches c ON w.assigned_coach_id = c.id
       WHERE w.section = ?
       ORDER BY w.shop_code ASC, w.id ASC`,
      [userSection]
    );

    // 3. Calculate Section KPI Statistics
    const totalCoaches = sectionCoaches.length;
    const coachesUnderMaintenance = sectionCoaches.filter(
      (c) => c.current_status === 'Under Maintenance'
    ).length;
    const coachesAvailable = totalCoaches - coachesUnderMaintenance;

    const pendingWorkOrders = workOrders.filter((w) => w.status === 'Pending').length;
    const inProgressWorkOrders = workOrders.filter((w) => w.status === 'In Progress').length;
    const criticalAlerts = workOrders.filter(
      (w) => w.priority === 'Critical' && w.status !== 'Completed'
    ).length;
    const completedWorkOrders = workOrders.filter((w) => w.status === 'Completed').length;

    // Staff statistics
    const totalStaff = staff.length;
    const activeStaff = staff.filter((s) => s.status === 'Active').length;
    const assignedStaff = staff.filter((s) => s.assigned_task || s.assigned_coach_id).length;
    const unassignedStaff = totalStaff - assignedStaff;

    res.json({
      section: userSection,
      supervisor: {
        name: sseName,
        employee_id: employeeId,
        role: req.user.role
      },
      stats: {
        totalCoaches,
        coachesAvailable,
        coachesUnderMaintenance,
        pendingWorkOrders,
        inProgressWorkOrders,
        criticalAlerts,
        completedWorkOrders,
        totalStaff,
        activeStaff,
        assignedStaff,
        unassignedStaff
      },
      coaches: sectionCoaches,
      workOrders: workOrders,
      staff: staff
    });
  } catch (error) {
    console.error('Error fetching section dashboard:', error);
    res.status(500).json({ error: 'Failed to load section dashboard data' });
  }
});

/**
 * POST /api/employee/work-orders
 * SSE creates a maintenance work order in their section
 */
router.post('/work-orders', async (req, res) => {
  try {
    const { coach_id, description, priority = 'Medium', cost = 0, remarks } = req.body;
    const userSection = req.user.section;

    if (!coach_id || !description) {
      return res.status(400).json({
        error: 'coach_id and description are required'
      });
    }

    // Verify coach exists
    const [coach] = await db.query('SELECT id, coach_number FROM coaches WHERE id = ?', [coach_id]);
    if (coach.length === 0) {
      return res.status(404).json({ error: 'Coach not found' });
    }

    const [result] = await db.query(
      `INSERT INTO maintenance_logs 
        (coach_id, section, description, status, priority, cost, remarks)
       VALUES (?, ?, ?, 'Pending', ?, ?, ?)`,
      [coach_id, userSection, description, priority, Number(cost), remarks || null]
    );

    res.status(201).json({
      message: 'Work order created successfully for your section',
      workOrderId: result.insertId,
      coach_number: coach[0].coach_number,
      section: userSection
    });
  } catch (error) {
    console.error('Error creating section work order:', error);
    res.status(500).json({ error: 'Failed to create work order' });
  }
});

/**
 * PATCH /api/employee/work-orders/:id
 * SSE updates a work order status or adds remarks
 */
router.patch('/work-orders/:id', async (req, res) => {
  try {
    const { status, remarks, priority, cost } = req.body;
    const userSection = req.user.section;

    // Check if work order exists in this SSE's section
    const [existing] = await db.query(
      'SELECT * FROM maintenance_logs WHERE id = ?',
      [req.params.id]
    );

    if (existing.length === 0) {
      return res.status(404).json({ error: 'Work order not found' });
    }

    // Ensure SSE can only manage their own section unless Admin
    if (req.user.role !== 'ADMIN' && existing[0].section !== userSection) {
      return res.status(403).json({
        error: `Unauthorized. This work order belongs to the '${existing[0].section}' section.`
      });
    }

    const updatedStatus = status || existing[0].status;
    const updatedRemarks = remarks !== undefined ? remarks : existing[0].remarks;
    const updatedPriority = priority || existing[0].priority;
    const updatedCost = cost !== undefined ? Number(cost) : existing[0].cost;

    await db.query(
      `UPDATE maintenance_logs 
       SET status = ?, remarks = ?, priority = ?, cost = ?
       WHERE id = ?`,
      [updatedStatus, updatedRemarks, updatedPriority, updatedCost, req.params.id]
    );

    res.json({
      message: 'Work order updated successfully',
      workOrderId: req.params.id,
      status: updatedStatus
    });
  } catch (error) {
    console.error('Error updating work order:', error);
    res.status(500).json({ error: 'Failed to update work order' });
  }
});


// -------------------------------------------------------------
// SSE SHOP STAFF & WORKER MANAGEMENT MODULE
// -------------------------------------------------------------

/**
 * GET /api/employee/staff
 * SSE views all staff/workers in their section with optional filters
 */
router.get('/staff', async (req, res) => {
  try {
    const userSection = req.user.section;
    let query = `
      SELECT 
        w.*,
        c.coach_number AS assigned_coach_number,
        c.coach_type AS assigned_coach_type,
        m.description AS assigned_work_order_desc
      FROM coach_shop_workers w
      LEFT JOIN coaches c ON w.assigned_coach_id = c.id
      LEFT JOIN maintenance_logs m ON w.assigned_work_order_id = m.id
      WHERE w.section = ?
    `;
    const params = [userSection];

    if (req.query.shop_code) {
      query += ' AND w.shop_code = ?';
      params.push(req.query.shop_code);
    }
    if (req.query.status) {
      query += ' AND w.status = ?';
      params.push(req.query.status);
    }
    if (req.query.designation) {
      query += ' AND w.designation = ?';
      params.push(req.query.designation);
    }
    if (req.query.assigned === 'true' || req.query.assigned === '1') {
      query += ' AND (w.assigned_task IS NOT NULL OR w.assigned_coach_id IS NOT NULL)';
    } else if (req.query.assigned === 'false' || req.query.assigned === '0') {
      query += ' AND w.assigned_task IS NULL AND w.assigned_coach_id IS NULL';
    }
    if (req.query.q || req.query.search) {
      const term = `%${(req.query.q || req.query.search).trim()}%`;
      query += ' AND (w.name LIKE ? OR w.employee_id LIKE ? OR w.ticket_no LIKE ? OR w.shop_name LIKE ? OR w.designation LIKE ?)';
      params.push(term, term, term, term, term);
    }

    query += ' ORDER BY w.shop_code ASC, w.id ASC';

    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching staff list:', error);
    res.status(500).json({ error: 'Failed to fetch staff members' });
  }
});

/**
 * POST /api/employee/staff
 * SSE adds a new worker to their section / shop
 */
router.post('/staff', async (req, res) => {
  try {
    const {
      name,
      designation,
      shop_code,
      shop_name,
      employee_id,
      ticket_no,
      sub_section,
      status = 'Active',
      assigned_task
    } = req.body;
    const userSection = req.user.section;
    const sseId = req.user.id;

    if (!name || !designation || !shop_code || !shop_name) {
      return res.status(400).json({
        error: 'name, designation, shop_code, and shop_name are required'
      });
    }

    const empId = employee_id || `CW-${Date.now().toString().slice(-6)}`;

    const [result] = await db.query(
      `INSERT INTO coach_shop_workers
       (employee_id, ticket_no, name, designation, shop_code, shop_name, sub_section, section, sse_id, status, assigned_task)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        empId,
        ticket_no || null,
        name,
        designation,
        shop_code,
        shop_name,
        sub_section || null,
        userSection,
        sseId,
        status,
        assigned_task || null
      ]
    );

    res.status(201).json({
      message: 'Worker added successfully to your shop',
      workerId: result.insertId,
      employee_id: empId,
      name,
      shop_name,
      shop_code
    });
  } catch (error) {
    console.error('Error adding worker:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Worker with this employee_id already exists' });
    }
    res.status(500).json({ error: 'Failed to add worker' });
  }
});

/**
 * POST /api/employee/assign-work
 * SSE assigns work / task / coach / work-order to a worker
 */
router.post('/assign-work', async (req, res) => {
  try {
    const { worker_id, assigned_task, coach_id, work_order_id } = req.body;
    const userSection = req.user.section;

    if (!worker_id) {
      return res.status(400).json({ error: 'worker_id is required' });
    }

    const [worker] = await db.query(
      'SELECT id, name, section FROM coach_shop_workers WHERE id = ?',
      [worker_id]
    );

    if (worker.length === 0) {
      return res.status(404).json({ error: 'Worker not found' });
    }

    if (req.user.role !== 'ADMIN' && worker[0].section !== userSection) {
      return res.status(403).json({ error: 'Unauthorized. You can only assign work to staff in your section.' });
    }

    let coachNumber = null;
    if (coach_id) {
      const [coach] = await db.query('SELECT coach_number FROM coaches WHERE id = ?', [coach_id]);
      if (coach.length === 0) return res.status(404).json({ error: 'Coach not found' });
      coachNumber = coach[0].coach_number;
    }

    if (work_order_id) {
      const [order] = await db.query('SELECT id FROM maintenance_logs WHERE id = ?', [work_order_id]);
      if (order.length === 0) return res.status(404).json({ error: 'Work order not found' });
    }

    await db.query(
      `UPDATE coach_shop_workers
       SET assigned_task = ?, assigned_coach_id = ?, assigned_work_order_id = ?
       WHERE id = ?`,
      [assigned_task || null, coach_id || null, work_order_id || null, worker_id]
    );

    res.json({
      message: `Work successfully assigned to ${worker[0].name}`,
      worker_id,
      assigned_task,
      coach_number: coachNumber
    });
  } catch (error) {
    console.error('Error assigning work:', error);
    res.status(500).json({ error: 'Failed to assign work' });
  }
});

/**
 * PATCH /api/employee/staff/:id/assign
 * Alternative route to assign work directly by worker ID in URL parameter
 */
router.patch('/staff/:id/assign', async (req, res) => {
  try {
    const worker_id = req.params.id;
    const { assigned_task, coach_id, work_order_id } = req.body;
    const userSection = req.user.section;

    const [worker] = await db.query(
      'SELECT id, name, section FROM coach_shop_workers WHERE id = ?',
      [worker_id]
    );

    if (worker.length === 0) {
      return res.status(404).json({ error: 'Worker not found' });
    }

    if (req.user.role !== 'ADMIN' && worker[0].section !== userSection) {
      return res.status(403).json({ error: 'Unauthorized to assign work to workers outside your section' });
    }

    await db.query(
      `UPDATE coach_shop_workers
       SET assigned_task = ?, assigned_coach_id = ?, assigned_work_order_id = ?
       WHERE id = ?`,
      [assigned_task || null, coach_id || null, work_order_id || null, worker_id]
    );

    res.json({
      message: `Work updated for ${worker[0].name}`,
      worker_id,
      assigned_task
    });
  } catch (error) {
    console.error('Error assigning work:', error);
    res.status(500).json({ error: 'Failed to assign work' });
  }
});

/**
 * POST /api/employee/staff/:id/unassign
 * SSE marks worker task as finished or unassigns them
 */
router.post('/staff/:id/unassign', async (req, res) => {
  try {
    const worker_id = req.params.id;
    const userSection = req.user.section;

    const [worker] = await db.query(
      'SELECT id, name, section FROM coach_shop_workers WHERE id = ?',
      [worker_id]
    );

    if (worker.length === 0) {
      return res.status(404).json({ error: 'Worker not found' });
    }

    if (req.user.role !== 'ADMIN' && worker[0].section !== userSection) {
      return res.status(403).json({ error: 'Unauthorized to modify workers outside your section' });
    }

    await db.query(
      `UPDATE coach_shop_workers
       SET assigned_task = NULL, assigned_coach_id = NULL, assigned_work_order_id = NULL
       WHERE id = ?`,
      [worker_id]
    );

    res.json({
      message: `Task successfully cleared for ${worker[0].name}`,
      worker_id
    });
  } catch (error) {
    console.error('Error clearing work assignment:', error);
    res.status(500).json({ error: 'Failed to clear assignment' });
  }
});

/**
 * DELETE /api/employee/staff/:id
 * SSE deletes/removes a worker from their shop
 */
router.delete('/staff/:id', async (req, res) => {
  try {
    const workerId = req.params.id;
    const userSection = req.user.section;

    const [worker] = await db.query(
      'SELECT id, name, section FROM coach_shop_workers WHERE id = ?',
      [workerId]
    );

    if (worker.length === 0) {
      return res.status(404).json({ error: 'Worker not found' });
    }

    if (req.user.role !== 'ADMIN' && worker[0].section !== userSection) {
      return res.status(403).json({ error: 'Unauthorized. You can only remove workers belonging to your section.' });
    }

    await db.query('DELETE FROM coach_shop_workers WHERE id = ?', [workerId]);

    res.json({
      message: `Worker '${worker[0].name}' deleted successfully`,
      workerId
    });
  } catch (error) {
    console.error('Error deleting worker:', error);
    res.status(500).json({ error: 'Failed to delete worker' });
  }
});

module.exports = router;
