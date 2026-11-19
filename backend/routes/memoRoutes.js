const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { verifyToken, loadShopSlug } = require('../middleware/authMiddleware');
const { shopBySlug } = require('../config/shops');

// All memo routes require JWT authentication
router.use(verifyToken);

/**
 * Audit Trail Logger Helper
 * Logs all inter-shop transitions and forwarding actions
 */
async function logMemoAction(memoId, action, performedById, shopCode, shopName, notes = null) {
  try {
    await db.query(
      `INSERT INTO inter_shop_memo_logs (memo_id, action, performed_by_id, shop_code, shop_name, notes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [memoId, action, performedById || null, shopCode || null, shopName || null, notes]
    );
  } catch (err) {
    console.warn('Audit log write warning:', err.message);
  }
}


/**
 * Defect memos: only the receiving shop (or IC/TDH / admin) may act, and every step is copied to the linked
 * defect so the coach passport, inspection sheet and shop lists show the fix everywhere.
 */
async function guardDefectMemo(req, res, memo) {
  if (!memo.defect_id) return true;
  if (['ADMIN', 'IC_TDH'].includes(req.user.role)) return true;
  const slug = await loadShopSlug(req.user);
  const shop = shopBySlug(slug);
  if (shop && shop.code === memo.receiver_shop_code) return true;
  res.status(403).json({ error: `Only ${memo.receiver_shop_name} can act on this defect memo.` });
  return false;
}
async function syncDefect(memo, status, user, remarks) {
  if (!memo.defect_id) return;
  if (status === 'Rectified') {
    await db.query("UPDATE coach_defects SET status = 'Rectified', rectified_at = CURRENT_TIMESTAMP, rectified_by = ?, rectification_remarks = ? WHERE id = ?", [user.name, remarks || null, memo.defect_id]);
  } else {
    await db.query("UPDATE coach_defects SET status = ? WHERE id = ? AND status <> 'Rectified'", [status, memo.defect_id]);
  }
}

/**
 * Generate a sequential/unique Railway Memo Number
 * Format: MEMO-YYYYMMDD-XXXX
 */
async function generateMemoNumber() {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const [rows] = await db.query(
    "SELECT COUNT(*) AS count FROM inter_shop_memos WHERE memo_number LIKE ?",
    [`MEMO-${dateStr}-%`]
  );
  const nextSeq = String((rows[0]?.count || 0) + 1).padStart(4, '0');
  return `MEMO-${dateStr}-${nextSeq}`;
}

/**
 * GET /api/memos/shops
 * Get directory of all workshop shops eligible to send and receive inter-shop memos
 */
router.get('/shops', async (req, res) => {
  try {
    const [staffShops] = await db.query(
      `SELECT 
        shop_code, 
        shop_name, 
        section,
        COUNT(id) AS active_workers
       FROM coach_shop_workers
       GROUP BY shop_code, shop_name, section
       ORDER BY shop_name ASC`
    );

    const standardShops = [
      { shop_code: '0516040', shop_name: 'Carriage & Wagon Depot', section: 'Carriage & Wagon' },
      { shop_code: '0516030', shop_name: 'Painting Shop', section: 'Carriage & Wagon' },
      { shop_code: '0516035', shop_name: 'Welding Shop', section: 'Carriage & Wagon' },
      { shop_code: '0516023', shop_name: 'Machine Shop', section: 'Carriage & Wagon' },
      { shop_code: '0516022', shop_name: 'Black Smith Shop', section: 'Carriage & Wagon' },
      { shop_code: '0516033', shop_name: 'Tin & Copper Smith Shop', section: 'Carriage & Wagon' },
      { shop_code: '0516018', shop_name: 'Trimming & Upholstering', section: 'Carriage & Wagon' },
      { shop_code: '0516039', shop_name: 'Motor Shop', section: 'Carriage & Wagon' },
      { shop_code: '0516010', shop_name: 'Electrical Shop', section: 'Electrical' },
      { shop_code: '0516050', shop_name: 'Wheel & Bogie Shop', section: 'Mechanical' }
    ];

    const shopMap = new Map();
    standardShops.forEach(s => shopMap.set(s.shop_code, { ...s, active_workers: 0 }));
    staffShops.forEach(s => shopMap.set(s.shop_code, { ...s, active_workers: Number(s.active_workers) }));

    res.json(Array.from(shopMap.values()));
  } catch (error) {
    console.error('Error fetching workshop shops:', error);
    res.status(500).json({ error: 'Failed to fetch workshop shops' });
  }
});

/**
 * POST /api/memos
 * Create a new Inter-Shop Memo (Supports Top-level or Sub-memo forwarding via parent_memo_id)
 */
router.post('/', async (req, res) => {
  try {
    const {
      coach_id,
      parent_memo_id,
      sender_shop_code,
      sender_shop_name,
      receiver_shop_code,
      receiver_shop_name,
      component_name,
      quantity = 1,
      work_required,
      priority = 'Medium',
      remarks
    } = req.body;

    const sseId = req.user.id;

    if (!coach_id || !sender_shop_code || !sender_shop_name || !receiver_shop_code || !receiver_shop_name || !component_name || !work_required) {
      return res.status(400).json({
        error: 'coach_id, sender_shop_code, sender_shop_name, receiver_shop_code, receiver_shop_name, component_name, and work_required are required'
      });
    }

    // 1. Verify Coach exists
    const [coach] = await db.query('SELECT id, coach_number, coach_type FROM coaches WHERE id = ?', [coach_id]);
    if (coach.length === 0) {
      return res.status(404).json({ error: 'Coach not found' });
    }

    // 2. If parent_memo_id is provided, verify it exists (chained internal transfer)
    let parentMemo = null;
    if (parent_memo_id) {
      const [parent] = await db.query('SELECT id, memo_number, coach_id, receiver_shop_code FROM inter_shop_memos WHERE id = ?', [parent_memo_id]);
      if (parent.length === 0) {
        return res.status(404).json({ error: 'Parent memo not found' });
      }
      parentMemo = parent[0];
    }

    const memoNumber = await generateMemoNumber();

    const [result] = await db.query(
      `INSERT INTO inter_shop_memos 
        (memo_number, parent_memo_id, coach_id, sender_shop_code, sender_shop_name, sender_sse_id,
         receiver_shop_code, receiver_shop_name, component_name, quantity, work_required, priority, status, remarks)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Dispatched', ?)`,
      [
        memoNumber,
        parent_memo_id || null,
        coach_id,
        sender_shop_code,
        sender_shop_name,
        sseId,
        receiver_shop_code,
        receiver_shop_name,
        component_name,
        Number(quantity) || 1,
        work_required,
        priority,
        remarks || null
      ]
    );

    const newMemoId = result.insertId;

    // Bell notification for the receiving shop (matched by its railway shop code).
    try {
      const target = require('../config/shops').shopByCode(receiver_shop_code);
      if (target) await require('../lib/notify').notifyShops(db, [target.slug], { type: 'defect_memo', title: `Inter-shop memo ${memoNumber} from ${sender_shop_name}`, body: `${component_name}: ${work_required}`, metadata: { memoId: newMemoId, coachId: coach_id } }, null, sseId);
    } catch (notifyError) { console.warn('Memo bell notification failed:', notifyError.message); }

    // Log action in audit trail
    await logMemoAction(
      newMemoId,
      'Dispatched',
      sseId,
      sender_shop_code,
      sender_shop_name,
      parent_memo_id 
        ? `Sub-memo dispatched to ${receiver_shop_name} under parent ${parentMemo.memo_number}`
        : `Primary memo created and dispatched to ${receiver_shop_name}`
    );

    if (parent_memo_id) {
      await logMemoAction(
        parent_memo_id,
        'Forwarded',
        sseId,
        sender_shop_code,
        sender_shop_name,
        `Sub-memo ${memoNumber} forwarded to ${receiver_shop_name} for internal assistance`
      );
    }

    res.status(201).json({
      message: parent_memo_id 
        ? `Sub-memo created successfully and forwarded to ${receiver_shop_name}` 
        : `Inter-shop memo created and dispatched to ${receiver_shop_name}`,
      memo_id: newMemoId,
      memo_number: memoNumber,
      is_sub_memo: Boolean(parent_memo_id),
      parent_memo_number: parentMemo?.memo_number || null,
      coach_number: coach[0].coach_number,
      sender_shop: sender_shop_name,
      receiver_shop: receiver_shop_name,
      status: 'Dispatched'
    });
  } catch (error) {
    console.error('Error creating inter-shop memo:', error);
    res.status(500).json({ error: 'Failed to create inter-shop memo' });
  }
});

/**
 * POST /api/memos/:id/forward
 * Quick Forwarding Endpoint:
 * Current shop finds an internal defect/problem and routes a sub-memo to another shop
 * e.g., Painting Shop receives coach parts, discovers a crack/weld defect, and forwards to Welding Shop.
 */
router.post('/:id/forward', async (req, res) => {
  try {
    const parentId = req.params.id;
    const {
      receiver_shop_code,
      receiver_shop_name,
      work_required,
      reason, // defect reason found during inspection/repair
      component_name,
      quantity,
      priority,
      remarks
    } = req.body;

    const sseId = req.user.id;

    if (!receiver_shop_code || !receiver_shop_name || !work_required) {
      return res.status(400).json({
        error: 'receiver_shop_code, receiver_shop_name, and work_required are required'
      });
    }

    // 1. Fetch parent memo
    const [parents] = await db.query(
      `SELECT m.*, c.coach_number, c.coach_type 
       FROM inter_shop_memos m 
       JOIN coaches c ON m.coach_id = c.id 
       WHERE m.id = ?`,
      [parentId]
    );

    if (parents.length === 0) {
      return res.status(404).json({ error: 'Parent memo not found' });
    }

    const parentMemo = parents[0];

    // Cannot forward if already Returned or Completed
    if (parentMemo.status === 'Returned' || parentMemo.status === 'Completed') {
      return res.status(400).json({
        error: `Cannot forward memo ${parentMemo.memo_number} because it has already been marked as '${parentMemo.status}'.`
      });
    }

    // 2. The sender shop of this forward is the receiver shop of the parent memo
    const senderShopCode = parentMemo.receiver_shop_code;
    const senderShopName = parentMemo.receiver_shop_name;

    if (senderShopCode === receiver_shop_code) {
      return res.status(400).json({
        error: 'Receiver shop cannot be the same as your current shop.'
      });
    }

    const subMemoNumber = await generateMemoNumber();
    const finalComponentName = component_name || parentMemo.component_name;
    const finalQuantity = Number(quantity) || parentMemo.quantity || 1;
    const finalPriority = priority || parentMemo.priority || 'Medium';
    const forwardReason = reason || remarks || 'Additional internal shop repair required';

    // 3. Create the child sub-memo
    const [result] = await db.query(
      `INSERT INTO inter_shop_memos 
        (memo_number, parent_memo_id, coach_id, sender_shop_code, sender_shop_name, sender_sse_id,
         receiver_shop_code, receiver_shop_name, component_name, quantity, work_required, priority, status, forward_reason, remarks)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Dispatched', ?, ?)`,
      [
        subMemoNumber,
        parentMemo.id,
        parentMemo.coach_id,
        senderShopCode,
        senderShopName,
        sseId,
        receiver_shop_code,
        receiver_shop_name,
        finalComponentName,
        finalQuantity,
        work_required,
        finalPriority,
        forwardReason,
        remarks || null
      ]
    );

    const subMemoId = result.insertId;

    // 4. Update parent memo remarks with forwarding notation
    const updatedParentRemarks = parentMemo.remarks 
      ? `${parentMemo.remarks} | Sub-job forwarded to ${receiver_shop_name} (${subMemoNumber}): ${forwardReason}`
      : `Sub-job forwarded to ${receiver_shop_name} (${subMemoNumber}): ${forwardReason}`;

    await db.query(
      `UPDATE inter_shop_memos 
       SET remarks = ?, updated_at = CURRENT_TIMESTAMP 
       WHERE id = ?`,
      [updatedParentRemarks, parentMemo.id]
    );

    // 5. Audit logs for both parent and child
    await logMemoAction(
      parentMemo.id,
      'Forwarded',
      sseId,
      senderShopCode,
      senderShopName,
      `Forwarded sub-memo ${subMemoNumber} to ${receiver_shop_name}. Reason: ${forwardReason}`
    );

    await logMemoAction(
      subMemoId,
      'Dispatched',
      sseId,
      senderShopCode,
      senderShopName,
      `Sub-memo initiated from parent memo ${parentMemo.memo_number} (${senderShopName})`
    );

    res.status(201).json({
      message: `Internal repair order successfully forwarded from ${senderShopName} to ${receiver_shop_name}`,
      sub_memo_id: subMemoId,
      sub_memo_number: subMemoNumber,
      parent_memo_id: parentMemo.id,
      parent_memo_number: parentMemo.memo_number,
      coach_number: parentMemo.coach_number,
      component_name: finalComponentName,
      sender_shop: senderShopName,
      receiver_shop: receiver_shop_name,
      work_required,
      forward_reason: forwardReason,
      status: 'Dispatched'
    });
  } catch (error) {
    console.error('Error forwarding memo internally:', error);
    res.status(500).json({ error: 'Failed to forward memo internally' });
  }
});

/**
 * GET /api/memos/:id/chain
 * Complete chronological chain of custody:
 * Traces origin (e.g. C&W) -> intermediate hops (Painting -> Welding) -> current location & audit logs.
 */
router.get('/:id/chain', async (req, res) => {
  try {
    const memoId = Number(req.params.id);

    // 1. Fetch requested memo
    const [targetRows] = await db.query(
      `SELECT m.*, c.coach_number, c.coach_type
       FROM inter_shop_memos m
       JOIN coaches c ON m.coach_id = c.id
       WHERE m.id = ?`,
      [memoId]
    );

    if (targetRows.length === 0) {
      return res.status(404).json({ error: 'Memo not found' });
    }

    const currentMemo = targetRows[0];

    // 2. Trace up to Root Parent Memo
    let rootMemo = currentMemo;
    while (rootMemo.parent_memo_id) {
      const [pRows] = await db.query(
        `SELECT m.*, c.coach_number, c.coach_type
         FROM inter_shop_memos m
         JOIN coaches c ON m.coach_id = c.id
         WHERE m.id = ?`,
        [rootMemo.parent_memo_id]
      );
      if (pRows.length === 0) break;
      rootMemo = pRows[0];
    }

    // 3. Fetch all descendant memos in this coach tree
    const [allCoachMemos] = await db.query(
      `SELECT 
        m.*,
        c.coach_number,
        c.coach_type,
        w.name AS assigned_worker_name,
        w.designation AS assigned_worker_designation
       FROM inter_shop_memos m
       JOIN coaches c ON m.coach_id = c.id
       LEFT JOIN coach_shop_workers w ON m.assigned_worker_id = w.id
       WHERE m.coach_id = ?
       ORDER BY m.id ASC`,
      [currentMemo.coach_id]
    );

    // Build family tree connected to rootMemo
    const treeMemos = [];
    const idsInTree = new Set([rootMemo.id]);

    let addedNew = true;
    while (addedNew) {
      addedNew = false;
      for (const m of allCoachMemos) {
        if (!idsInTree.has(m.id) && m.parent_memo_id && idsInTree.has(m.parent_memo_id)) {
          idsInTree.add(m.id);
          addedNew = true;
        }
      }
    }

    for (const m of allCoachMemos) {
      if (idsInTree.has(m.id)) {
        treeMemos.push(m);
      }
    }

    // 4. Fetch audit logs for all memos in this tree
    const memoIdsArray = Array.from(idsInTree);
    let logs = [];
    if (memoIdsArray.length > 0) {
      const [logRows] = await db.query(
        `SELECT l.*, e.name AS performed_by_name, m.memo_number
         FROM inter_shop_memo_logs l
         JOIN inter_shop_memos m ON l.memo_id = m.id
         LEFT JOIN employees e ON l.performed_by_id = e.id
         WHERE l.memo_id IN (?)
         ORDER BY l.created_at ASC, l.id ASC`,
        [memoIdsArray]
      );
      logs = logRows;
    }

    // 5. Structure chronological chain hops
    const hops = treeMemos.map((m, idx) => ({
      hop_number: idx + 1,
      memo_id: m.id,
      memo_number: m.memo_number,
      parent_memo_id: m.parent_memo_id,
      sender_shop: {
        code: m.sender_shop_code,
        name: m.sender_shop_name
      },
      receiver_shop: {
        code: m.receiver_shop_code,
        name: m.receiver_shop_name
      },
      component_name: m.component_name,
      work_required: m.work_required,
      forward_reason: m.forward_reason || null,
      priority: m.priority,
      status: m.status,
      assigned_worker: m.assigned_worker_name ? `${m.assigned_worker_name} (${m.assigned_worker_designation || 'Staff'})` : null,
      dispatched_at: m.created_at,
      received_at: m.received_at,
      completed_at: m.completed_at,
      returned_at: m.returned_at,
      is_current_target: m.id === currentMemo.id
    }));

    const activeSubMemos = treeMemos.filter(m => m.id !== rootMemo.id && m.status !== 'Returned');

    res.json({
      coach: {
        id: currentMemo.coach_id,
        coach_number: currentMemo.coach_number,
        coach_type: currentMemo.coach_type
      },
      root_memo: {
        id: rootMemo.id,
        memo_number: rootMemo.memo_number,
        sender_shop: rootMemo.sender_shop_name,
        receiver_shop: rootMemo.receiver_shop_name,
        status: rootMemo.status
      },
      current_memo_id: currentMemo.id,
      is_sub_memo: Boolean(currentMemo.parent_memo_id),
      total_hops: hops.length,
      is_blocked_by_sub_memo: activeSubMemos.length > 0,
      active_sub_memo_count: activeSubMemos.length,
      hops,
      audit_logs: logs
    });
  } catch (error) {
    console.error('Error fetching memo chain:', error);
    res.status(500).json({ error: 'Failed to fetch memo chain' });
  }
});

/**
 * GET /api/memos/incoming
 * Destination Shop views memos waiting for or currently undergoing repair in their shop
 */
router.get('/incoming', async (req, res) => {
  try {
    const { shop_code, status, priority } = req.query;

    let query = `
      SELECT 
        m.*,
        c.coach_number,
        c.coach_type,
        w.name AS assigned_worker_name,
        w.designation AS assigned_worker_designation,
        p.memo_number AS parent_memo_number
      FROM inter_shop_memos m
      JOIN coaches c ON m.coach_id = c.id
      LEFT JOIN coach_shop_workers w ON m.assigned_worker_id = w.id
      LEFT JOIN inter_shop_memos p ON m.parent_memo_id = p.id
      WHERE 1=1
    `;
    const params = [];

    if (shop_code) {
      query += ' AND m.receiver_shop_code = ?';
      params.push(shop_code);
    }
    if (status) {
      query += ' AND m.status = ?';
      params.push(status);
    }
    if (priority) {
      query += ' AND m.priority = ?';
      params.push(priority);
    }

    query += ' ORDER BY m.id DESC';

    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching incoming memos:', error);
    res.status(500).json({ error: 'Failed to fetch incoming memos' });
  }
});

/**
 * GET /api/memos/outgoing
 * Sending Shop tracks where all their dispatched components currently are
 */
router.get('/outgoing', async (req, res) => {
  try {
    const { shop_code, status, coach_id } = req.query;

    let query = `
      SELECT 
        m.*,
        c.coach_number,
        c.coach_type,
        w.name AS assigned_worker_name,
        p.memo_number AS parent_memo_number
      FROM inter_shop_memos m
      JOIN coaches c ON m.coach_id = c.id
      LEFT JOIN coach_shop_workers w ON m.assigned_worker_id = w.id
      LEFT JOIN inter_shop_memos p ON m.parent_memo_id = p.id
      WHERE 1=1
    `;
    const params = [];

    if (shop_code) {
      query += ' AND m.sender_shop_code = ?';
      params.push(shop_code);
    }
    if (status) {
      query += ' AND m.status = ?';
      params.push(status);
    }
    if (coach_id) {
      query += ' AND m.coach_id = ?';
      params.push(coach_id);
    }

    query += ' ORDER BY m.id DESC';

    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching outgoing memos:', error);
    res.status(500).json({ error: 'Failed to fetch outgoing memos' });
  }
});

/**
 * GET /api/memos/coach/:coachId
 * Full breakdown of all components & sub-transfers for a specific coach
 */
router.get('/coach/:coachId', async (req, res) => {
  try {
    const coachId = req.params.coachId;

    const [coach] = await db.query('SELECT * FROM coaches WHERE id = ?', [coachId]);
    if (coach.length === 0) {
      return res.status(404).json({ error: 'Coach not found' });
    }

    const [memos] = await db.query(
      `SELECT 
        m.*,
        w.name AS assigned_worker_name,
        p.memo_number AS parent_memo_number
       FROM inter_shop_memos m
       LEFT JOIN coach_shop_workers w ON m.assigned_worker_id = w.id
       LEFT JOIN inter_shop_memos p ON m.parent_memo_id = p.id
       WHERE m.coach_id = ?
       ORDER BY m.parent_memo_id ASC, m.id ASC`,
      [coachId]
    );

    // Build hierarchy (top-level memos with nested sub_memos)
    const memoMap = new Map();
    const topLevelMemos = [];

    memos.forEach(m => {
      m.sub_memos = [];
      memoMap.set(m.id, m);
    });

    memos.forEach(m => {
      if (m.parent_memo_id && memoMap.has(m.parent_memo_id)) {
        memoMap.get(m.parent_memo_id).sub_memos.push(m);
      } else {
        topLevelMemos.push(m);
      }
    });

    const summary = {
      total_components: memos.length,
      dispatched: memos.filter(m => m.status === 'Dispatched').length,
      received: memos.filter(m => m.status === 'Received').length,
      in_progress: memos.filter(m => m.status === 'In Progress').length,
      completed: memos.filter(m => m.status === 'Completed').length,
      returned: memos.filter(m => m.status === 'Returned').length
    };

    res.json({
      coach: coach[0],
      summary,
      memos: topLevelMemos
    });
  } catch (error) {
    console.error('Error fetching coach memo tracking:', error);
    res.status(500).json({ error: 'Failed to fetch coach memo tracking' });
  }
});

/**
 * GET /api/memos/:id
 * Single memo details with parent info & child sub-memos
 */
router.get('/:id', async (req, res) => {
  try {
    const [memos] = await db.query(
      `SELECT 
        m.*,
        c.coach_number,
        c.coach_type,
        w.name AS assigned_worker_name,
        w.designation AS assigned_worker_designation,
        p.memo_number AS parent_memo_number,
        p.sender_shop_name AS parent_sender_shop
       FROM inter_shop_memos m
       JOIN coaches c ON m.coach_id = c.id
       LEFT JOIN coach_shop_workers w ON m.assigned_worker_id = w.id
       LEFT JOIN inter_shop_memos p ON m.parent_memo_id = p.id
       WHERE m.id = ?`,
      [req.params.id]
    );

    if (memos.length === 0) {
      return res.status(404).json({ error: 'Memo not found' });
    }

    const memo = memos[0];

    // Fetch any sub-memos forwarded from this job
    const [subMemos] = await db.query(
      `SELECT 
        s.*,
        w.name AS assigned_worker_name
       FROM inter_shop_memos s
       LEFT JOIN coach_shop_workers w ON s.assigned_worker_id = w.id
       WHERE s.parent_memo_id = ?
       ORDER BY s.id ASC`,
      [memo.id]
    );

    memo.sub_memos = subMemos;
    res.json(memo);
  } catch (error) {
    console.error('Error fetching memo details:', error);
    res.status(500).json({ error: 'Failed to fetch memo details' });
  }
});

/**
 * PATCH /api/memos/:id/receive
 * Receiving shop acknowledges physical receipt of parts
 */
router.patch('/:id/receive', async (req, res) => {
  try {
    const [memo] = await db.query('SELECT * FROM inter_shop_memos WHERE id = ?', [req.params.id]);
    if (memo.length === 0) return res.status(404).json({ error: 'Memo not found' });
    if (!(await guardDefectMemo(req, res, memo[0]))) return;
    await syncDefect(memo[0], 'Received', req.user);

    await db.query(
      "UPDATE inter_shop_memos SET status = 'Received', received_at = CURRENT_TIMESTAMP WHERE id = ?",
      [req.params.id]
    );

    await logMemoAction(
      memo[0].id,
      'Received',
      req.user.id,
      memo[0].receiver_shop_code,
      memo[0].receiver_shop_name,
      `Component physical receipt confirmed at ${memo[0].receiver_shop_name}`
    );

    res.json({
      message: `Component receipt acknowledged by ${memo[0].receiver_shop_name}`,
      memo_id: req.params.id,
      status: 'Received'
    });
  } catch (error) {
    console.error('Error receiving memo:', error);
    res.status(500).json({ error: 'Failed to acknowledge memo receipt' });
  }
});

/**
 * PATCH /api/memos/:id/assign
 * Receiving shop assigns a technician/worker from their shop to repair the component
 */
router.patch('/:id/assign', async (req, res) => {
  try {
    const { worker_id, remarks } = req.body;
    if (!worker_id) {
      return res.status(400).json({ error: 'worker_id is required' });
    }

    const [worker] = await db.query('SELECT id, name, designation, shop_code FROM coach_shop_workers WHERE id = ?', [worker_id]);
    if (worker.length === 0) return res.status(404).json({ error: 'Worker not found' });

    const [memo] = await db.query('SELECT * FROM inter_shop_memos WHERE id = ?', [req.params.id]);
    if (memo.length === 0) return res.status(404).json({ error: 'Memo not found' });
    if (!(await guardDefectMemo(req, res, memo[0]))) return;
    await syncDefect(memo[0], 'In progress', req.user);

    await db.query(
      `UPDATE inter_shop_memos 
       SET assigned_worker_id = ?, status = 'In Progress', remarks = COALESCE(?, remarks)
       WHERE id = ?`,
      [worker_id, remarks || null, req.params.id]
    );

    // Also update worker's assigned task
    await db.query(
      `UPDATE coach_shop_workers
       SET assigned_task = ?
       WHERE id = ?`,
      [`Memo ${memo[0].memo_number}: ${memo[0].work_required}`, worker_id]
    );

    await logMemoAction(
      memo[0].id,
      'Assigned',
      req.user.id,
      memo[0].receiver_shop_code,
      memo[0].receiver_shop_name,
      `Work order assigned to ${worker[0].name} (${worker[0].designation})`
    );

    res.json({
      message: `Work order assigned to ${worker[0].name}`,
      memo_id: req.params.id,
      worker_name: worker[0].name,
      status: 'In Progress'
    });
  } catch (error) {
    console.error('Error assigning worker to memo:', error);
    res.status(500).json({ error: 'Failed to assign worker' });
  }
});

/**
 * PATCH /api/memos/:id/complete
 * Receiving shop finishes repair
 */
router.patch('/:id/complete', async (req, res) => {
  try {
    const { remarks } = req.body;

    const [memo] = await db.query('SELECT * FROM inter_shop_memos WHERE id = ?', [req.params.id]);
    if (memo.length === 0) return res.status(404).json({ error: 'Memo not found' });
    if (!(await guardDefectMemo(req, res, memo[0]))) return;
    await syncDefect(memo[0], 'Rectified', req.user, remarks);

    await db.query(
      `UPDATE inter_shop_memos 
       SET status = 'Completed', completed_at = CURRENT_TIMESTAMP, remarks = COALESCE(?, remarks)
       WHERE id = ?`,
      [remarks || null, req.params.id]
    );

    await logMemoAction(
      memo[0].id,
      'Completed',
      req.user.id,
      memo[0].receiver_shop_code,
      memo[0].receiver_shop_name,
      remarks || `Repair work completed by ${memo[0].receiver_shop_name}. Ready for return dispatch.`
    );

    res.json({
      message: `Repair completed for ${memo[0].component_name}. Ready for return dispatch.`,
      memo_id: req.params.id,
      status: 'Completed'
    });
  } catch (error) {
    console.error('Error completing memo:', error);
    res.status(500).json({ error: 'Failed to complete memo' });
  }
});

/**
 * PATCH /api/memos/:id/return
 * Target shop returns component back to sender (or parent shop in chain)
 */
router.patch('/:id/return', async (req, res) => {
  try {
    const [memo] = await db.query('SELECT * FROM inter_shop_memos WHERE id = ?', [req.params.id]);
    if (memo.length === 0) return res.status(404).json({ error: 'Memo not found' });

    await db.query(
      "UPDATE inter_shop_memos SET status = 'Returned', returned_at = CURRENT_TIMESTAMP WHERE id = ?",
      [req.params.id]
    );

    // If worker was assigned, clear their active task
    if (memo[0].assigned_worker_id) {
      await db.query(
        "UPDATE coach_shop_workers SET assigned_task = NULL WHERE id = ?",
        [memo[0].assigned_worker_id]
      );
    }

    await logMemoAction(
      memo[0].id,
      'Returned',
      req.user.id,
      memo[0].receiver_shop_code,
      memo[0].receiver_shop_name,
      `Component returned back to ${memo[0].sender_shop_name}`
    );

    // If this was a sub-memo, notify/log on the parent memo
    if (memo[0].parent_memo_id) {
      await logMemoAction(
        memo[0].parent_memo_id,
        'Remark_Added',
        req.user.id,
        memo[0].sender_shop_code,
        memo[0].sender_shop_name,
        `Sub-repair ${memo[0].memo_number} completed and returned by ${memo[0].receiver_shop_name}`
      );
    }

    res.json({
      message: `${memo[0].component_name} successfully dispatched back to ${memo[0].sender_shop_name}`,
      memo_id: req.params.id,
      returned_to: memo[0].sender_shop_name,
      is_sub_memo: Boolean(memo[0].parent_memo_id),
      parent_memo_id: memo[0].parent_memo_id,
      status: 'Returned'
    });
  } catch (error) {
    console.error('Error returning memo component:', error);
    res.status(500).json({ error: 'Failed to mark component returned' });
  }
});

/**
 * DELETE /api/memos/:id
 * Delete a memo if still in Dispatched state
 */
router.delete('/:id', async (req, res) => {
  try {
    const [memo] = await db.query('SELECT status FROM inter_shop_memos WHERE id = ?', [req.params.id]);
    if (memo.length === 0) return res.status(404).json({ error: 'Memo not found' });

    if (memo[0].status !== 'Dispatched') {
      return res.status(400).json({ error: `Cannot delete memo with status '${memo[0].status}'. It has already been processed.` });
    }

    await db.query('DELETE FROM inter_shop_memos WHERE id = ?', [req.params.id]);
    res.json({ message: 'Memo deleted successfully' });
  } catch (error) {
    console.error('Error deleting memo:', error);
    res.status(500).json({ error: 'Failed to delete memo' });
  }
});

module.exports = router;
