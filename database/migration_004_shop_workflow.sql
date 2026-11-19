-- ============================================================
-- Migration 004: Shop Workflow — Section 6 Data Model
-- Per-shop: staff, sub-work catalog, daily assignment,
-- daily work report (DWR), audit log, statistics
-- Manual refs: s2009, s2010, Section 6.1–6.8
-- ============================================================

USE heritagex;

-- ── Shop Staff ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS shop_staff (
  id INT AUTO_INCREMENT PRIMARY KEY,
  shop_slug        VARCHAR(60)  NOT NULL,
  employee_no      VARCHAR(50)  NOT NULL,
  name             VARCHAR(100) NOT NULL,
  designation      ENUM(
    'SSE', 'SE/JE', 'Multiskilled C&W Technician', 'Fitter', 'Carpenter',
    'Electrician', 'Painter', 'Welder', 'Blacksmith', 'Tinsmith/Coppersmith',
    'Machinist', 'Trimmer', 'Helper', 'Cleaner', 'Other'
  ) NOT NULL DEFAULT 'Other',
  designation_custom VARCHAR(80) NULL,   -- used when designation = 'Other'
  skill_trades     TEXT NULL,            -- JSON array of skill strings
  phone            VARCHAR(20) NULL,
  is_active        TINYINT(1) NOT NULL DEFAULT 1,
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_staff_no (shop_slug, employee_no)
) ENGINE=InnoDB;

-- ── Staff Attendance ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS staff_attendance (
  id INT AUTO_INCREMENT PRIMARY KEY,
  shop_slug   VARCHAR(60)  NOT NULL,
  staff_id    INT          NOT NULL,
  work_date   DATE         NOT NULL,
  status      ENUM('Present', 'Absent', 'Leave') NOT NULL DEFAULT 'Present',
  noted_by    VARCHAR(100) NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_att (shop_slug, staff_id, work_date),
  FOREIGN KEY (staff_id) REFERENCES shop_staff(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ── Sub-Work Catalog ──────────────────────────────────────────────────────────
-- One row per selectable sub-work item in a shop's drop-box.
-- is_default=1 rows come from the seeded manual catalog.
-- SSE can add custom rows (is_default=0), enable/disable default rows, reorder.
CREATE TABLE IF NOT EXISTS sub_work_catalog (
  id                 INT AUTO_INCREMENT PRIMARY KEY,
  shop_slug          VARCHAR(60)  NOT NULL,
  code               VARCHAR(30)  NOT NULL,   -- e.g. CW-001, WHL-007
  name               VARCHAR(255) NOT NULL,
  work_group         VARCHAR(100) NULL,        -- grouping label for the dropdown
  manual_ref         VARCHAR(100) NULL,        -- e.g. "s2009 C&W Shop step 3"
  applies_to         SET('MOH','POH','BOTH','SHED') NOT NULL DEFAULT 'BOTH',
  std_hours          DECIMAL(5,2) NULL,        -- optional standard hours
  depends_on         TEXT NULL,                -- JSON array of catalog codes
  must_not_overlap   TEXT NULL,                -- JSON array of catalog codes
  measure_fields     TEXT NULL,                -- JSON array of {name,unit,min,max}
  is_default         TINYINT(1) NOT NULL DEFAULT 0,
  is_active          TINYINT(1) NOT NULL DEFAULT 1,
  sort_order         INT NOT NULL DEFAULT 0,
  created_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_catalog (shop_slug, code)
) ENGINE=InnoDB;

-- ── Shop Dropdown Options ─────────────────────────────────────────────────────
-- Holds all per-shop configurable dropdown lists (work areas, hold-up reasons, etc.)
CREATE TABLE IF NOT EXISTS shop_dropdown_options (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  shop_slug  VARCHAR(60)  NOT NULL,
  list_name  VARCHAR(60)  NOT NULL,  -- e.g. 'work_area', 'holdup_reason', 'defect_category'
  value      VARCHAR(255) NOT NULL,
  is_active  TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  UNIQUE KEY uq_opt (shop_slug, list_name, value)
) ENGINE=InnoDB;

-- ── Job Orders ────────────────────────────────────────────────────────────────
-- Issued by the C&W parent shop to child shops (Section 2 step 3).
CREATE TABLE IF NOT EXISTS job_orders (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  visit_id     INT          NOT NULL,  -- links to workshop_visits
  coach_id     INT          NOT NULL,
  parent_shop  VARCHAR(60)  NOT NULL DEFAULT 'carriage-wagon',
  target_shop  VARCHAR(60)  NOT NULL,
  order_no     VARCHAR(50)  NOT NULL UNIQUE,
  visit_type   VARCHAR(10)  NOT NULL,  -- MOH or POH
  issued_by_id INT          NULL,
  issued_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  status       ENUM('Issued','Accepted','In Progress','Completed','Returned') NOT NULL DEFAULT 'Issued',
  accepted_at  TIMESTAMP    NULL,
  completed_at TIMESTAMP    NULL,
  returned_at  TIMESTAMP    NULL,
  notes        TEXT         NULL,
  FOREIGN KEY (visit_id)     REFERENCES workshop_visits(id) ON DELETE CASCADE,
  FOREIGN KEY (coach_id)     REFERENCES coaches(id)         ON DELETE CASCADE,
  FOREIGN KEY (issued_by_id) REFERENCES employees(id)       ON DELETE SET NULL
) ENGINE=InnoDB;

-- ── Job Order Items ───────────────────────────────────────────────────────────
-- Each line of the job order = one sub-work from the catalog.
CREATE TABLE IF NOT EXISTS job_order_items (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  job_order_id INT         NOT NULL,
  catalog_id  INT          NOT NULL,  -- sub_work_catalog
  qty_planned DECIMAL(8,2) NULL,
  status      ENUM('Pending','In Progress','Done') NOT NULL DEFAULT 'Pending',
  done_at     TIMESTAMP    NULL,
  notes       TEXT         NULL,
  FOREIGN KEY (job_order_id) REFERENCES job_orders(id)        ON DELETE CASCADE,
  FOREIGN KEY (catalog_id)   REFERENCES sub_work_catalog(id)  ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ── Shop Daily Assignments ────────────────────────────────────────────────────
-- Each row = one task assigned on a given date (Section 6.3).
CREATE TABLE IF NOT EXISTS shop_assignments (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  shop_slug     VARCHAR(60)  NOT NULL,
  work_date     DATE         NOT NULL,
  coach_id      INT          NULL,
  job_order_id  INT          NULL,
  catalog_id    INT          NOT NULL,
  qty_planned   DECIMAL(8,2) NULL,
  priority      ENUM('Low','Normal','High','Critical') NOT NULL DEFAULT 'Normal',
  status        ENUM('Assigned','Working','Done','Held Up') NOT NULL DEFAULT 'Assigned',
  holdup_reason VARCHAR(255) NULL,
  work_area     VARCHAR(100) NULL,
  notes         TEXT         NULL,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (coach_id)    REFERENCES coaches(id)           ON DELETE SET NULL,
  FOREIGN KEY (job_order_id) REFERENCES job_orders(id)       ON DELETE SET NULL,
  FOREIGN KEY (catalog_id)  REFERENCES sub_work_catalog(id)  ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ── Assignment → Worker mapping ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS assignment_workers (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  assignment_id  INT NOT NULL,
  staff_id       INT NOT NULL,
  hours_planned  DECIMAL(5,2) NULL,
  hours_actual   DECIMAL(5,2) NULL,
  UNIQUE KEY uq_aw (assignment_id, staff_id),
  FOREIGN KEY (assignment_id) REFERENCES shop_assignments(id) ON DELETE CASCADE,
  FOREIGN KEY (staff_id)      REFERENCES shop_staff(id)       ON DELETE CASCADE
) ENGINE=InnoDB;

-- ── Daily Work Reports ────────────────────────────────────────────────────────
-- One DWR per shop per working day (Section 6.6).
CREATE TABLE IF NOT EXISTS shop_daily_reports (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  shop_slug     VARCHAR(60)  NOT NULL,
  report_date   DATE         NOT NULL,
  status        ENUM('Draft','Submitted') NOT NULL DEFAULT 'Draft',
  submitted_by  INT          NULL,
  submitted_at  TIMESTAMP    NULL,
  locked        TINYINT(1)   NOT NULL DEFAULT 0,
  reopen_reason TEXT         NULL,
  reopen_by     INT          NULL,
  reopen_at     TIMESTAMP    NULL,
  notes         TEXT         NULL,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_dwr (shop_slug, report_date),
  FOREIGN KEY (submitted_by) REFERENCES employees(id) ON DELETE SET NULL,
  FOREIGN KEY (reopen_by)    REFERENCES employees(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ── DWR Lines ─────────────────────────────────────────────────────────────────
-- One line per assignment in the DWR (Section 6.6).
CREATE TABLE IF NOT EXISTS shop_report_lines (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  report_id       INT          NOT NULL,
  assignment_id   INT          NOT NULL,
  qty_done        DECIMAL(8,2) NULL,
  pct_done        TINYINT      NULL,   -- 0–100
  status          ENUM('Assigned','Working','Done','Held Up') NOT NULL DEFAULT 'Assigned',
  holdup_reason   VARCHAR(255) NULL,
  material_used   TEXT         NULL,   -- JSON [{item,qty,unit}]
  measurements    TEXT         NULL,   -- JSON matching catalog measure_fields
  remark_preset   VARCHAR(255) NULL,
  remark_free     TEXT         NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (report_id)    REFERENCES shop_daily_reports(id) ON DELETE CASCADE,
  FOREIGN KEY (assignment_id) REFERENCES shop_assignments(id)  ON DELETE CASCADE
) ENGINE=InnoDB;

-- ── General Audit Log ─────────────────────────────────────────────────────────
-- Tracks every write to settings, catalog, staff, DWR reopen, etc.
CREATE TABLE IF NOT EXISTS shop_audit_log (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  shop_slug   VARCHAR(60)  NOT NULL,
  actor_id    INT          NULL,
  actor_name  VARCHAR(100) NULL,
  actor_role  VARCHAR(50)  NULL,
  action      VARCHAR(80)  NOT NULL,   -- e.g. 'STAFF_EDITED', 'CATALOG_DISABLED'
  target_type VARCHAR(60)  NULL,       -- e.g. 'shop_staff', 'sub_work_catalog'
  target_id   INT          NULL,
  old_value   TEXT         NULL,
  new_value   TEXT         NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_shop (shop_slug, created_at)
) ENGINE=InnoDB;

-- ── Seed: default shop dropdown options ───────────────────────────────────────
INSERT IGNORE INTO shop_dropdown_options (shop_slug, list_name, value, sort_order)
SELECT s.slug, 'work_area', v.val, v.ord
FROM (
  SELECT 'roof' val, 1 ord UNION ALL SELECT 'side body',2 UNION ALL
  SELECT 'end body',3 UNION ALL SELECT 'floor',4 UNION ALL
  SELECT 'toilet',5 UNION ALL SELECT 'underframe',6 UNION ALL
  SELECT 'bogie',7 UNION ALL SELECT 'interior',8 UNION ALL SELECT 'exterior',9
) v
JOIN (SELECT DISTINCT slug FROM (
  SELECT 'cw-tdh-shed' slug UNION ALL SELECT 'carriage-wagon' UNION ALL
  SELECT 'machine-shop' UNION ALL SELECT 'blacksmith' UNION ALL
  SELECT 'tin-copper' UNION ALL SELECT 'welding' UNION ALL SELECT 'boiler-welding' UNION ALL
  SELECT 'painting' UNION ALL SELECT 'trimming' UNION ALL SELECT 'motor' UNION ALL
  SELECT 'electrical' UNION ALL SELECT 'wheel-shop' UNION ALL SELECT 'carpenter' UNION ALL
  SELECT 'erecting' UNION ALL SELECT 'admin-stores'
) x) s;

INSERT IGNORE INTO shop_dropdown_options (shop_slug, list_name, value, sort_order)
SELECT s.slug, 'holdup_reason', v.val, v.ord
FROM (
  SELECT 'Waiting material'            val, 1 ord UNION ALL
  SELECT 'Waiting for another shop',2 UNION ALL
  SELECT 'Manpower short',3 UNION ALL
  SELECT 'Machine breakdown',4 UNION ALL
  SELECT 'Awaiting inspection/NDT',5 UNION ALL
  SELECT 'Awaiting ADME/Director decision',6 UNION ALL
  SELECT 'Drying time',7
) v
JOIN (SELECT DISTINCT slug FROM (
  SELECT 'cw-tdh-shed' slug UNION ALL SELECT 'carriage-wagon' UNION ALL
  SELECT 'machine-shop' UNION ALL SELECT 'blacksmith' UNION ALL
  SELECT 'tin-copper' UNION ALL SELECT 'welding' UNION ALL SELECT 'boiler-welding' UNION ALL
  SELECT 'painting' UNION ALL SELECT 'trimming' UNION ALL SELECT 'motor' UNION ALL
  SELECT 'electrical' UNION ALL SELECT 'wheel-shop' UNION ALL SELECT 'carpenter' UNION ALL
  SELECT 'erecting' UNION ALL SELECT 'admin-stores'
) x) s;


-- ── Seed: Sub-Work Catalog (default items from Section 6.4) ──────────────────
-- C&W Shop / TDH (parent) – s2009/s2010/s3011/s3012
INSERT IGNORE INTO sub_work_catalog
  (shop_slug, code, name, work_group, manual_ref, applies_to, std_hours, is_default, sort_order)
VALUES
  ('carriage-wagon','CW-001','Receive coach & check Repair Book and deficiency list','Incoming','s208, s3001','BOTH',NULL,1,10),
  ('carriage-wagon','CW-002','Pre-inspection: underframe clean and rot check','Pre-Inspection','s3011 §2','BOTH',NULL,1,20),
  ('carriage-wagon','CW-003','Pre-inspection: exterior panels/roof/frame','Pre-Inspection','s3011 §3','BOTH',NULL,1,30),
  ('carriage-wagon','CW-004','Hosepipe water-ingress check (exterior)','Pre-Inspection','s2009','BOTH',NULL,1,40),
  ('carriage-wagon','CW-005','Pre-inspection: interior, floor, seats, doors, windows','Pre-Inspection','s3011 §5','BOTH',NULL,1,50),
  ('carriage-wagon','CW-006','Pre-inspection: electrical and toilet','Pre-Inspection','s3011 §6','BOTH',NULL,1,60),
  ('carriage-wagon','CW-007','Single Car Air Brake Test – incoming (air-braked coaches only)','Air Brake','s4009','BOTH',NULL,1,70),
  ('carriage-wagon','CW-008','Write MOH/POH plan and material list','Planning','s2009','BOTH',NULL,1,80),
  ('carriage-wagon','CW-009','Lift coach off bogies','Lifting','s2009','BOTH',NULL,1,90),
  ('carriage-wagon','CW-010','Separate body from underframe (wooden-frame coach, serious chassis work)','Lifting','s2009','BOTH',NULL,1,100),
  ('carriage-wagon','CW-011','Strip interior and remove seats (cover good seats)','Lifting','s2009','BOTH',NULL,1,110),
  ('carriage-wagon','CW-012','Issue job orders to shops','Planning','s2009','BOTH',NULL,1,120),
  ('carriage-wagon','CW-013','Reassemble body on underframe/bogies','Assembly','s2009','BOTH',NULL,1,130),
  ('carriage-wagon','CW-014','Trammel check of bogies (±3 mm) and level on track','Quality','s2009 QC, Annexure 2','BOTH',2,1,140),
  ('carriage-wagon','CW-015','Brake rigging assembly, slack adjuster, hand/foot/screw brake test','Brake','s2009','BOTH',NULL,1,150),
  ('carriage-wagon','CW-016','Single Car Air Brake Test – outgoing, manual release, guard valve, BP vs master gauge, 100% brake power','Brake','s4009–s4013, s3010','BOTH',NULL,1,160),
  ('carriage-wagon','CW-017','Buffer height check','Quality','s2009 QC','BOTH',NULL,1,170),
  ('carriage-wagon','CW-018','Exterior hosepipe water-tightness test before test run','Quality','s2009 QC','BOTH',NULL,1,180),
  ('carriage-wagon','CW-019','Quality-pass inspections (12 for MOH, 13 for POH)','Quality','s2009–s2010','BOTH',NULL,1,190),
  ('carriage-wagon','CW-020','Test run','Outgoing','s2009','BOTH',NULL,1,200),
  ('carriage-wagon','CW-021','Outgoing form and registers, Repair Book entry','Outgoing','s3012','BOTH',NULL,1,210),
  ('carriage-wagon','CW-022','Weekly Clean before release (s1006)','Outgoing','s1006','BOTH',NULL,1,220);

-- Wheel & Bogie Shop (Shop 8A) – s2009 8A, Ch. 4-7
INSERT IGNORE INTO sub_work_catalog
  (shop_slug, code, name, work_group, manual_ref, applies_to, std_hours, is_default, sort_order)
VALUES
  ('wheel-shop','WHL-001','Dismantle bogie','Dismantling','s2009 Shop 8A','BOTH',NULL,1,10),
  ('wheel-shop','WHL-002','Measure parts against drawing tolerances','Inspection','s2009 Shop 8A','BOTH',NULL,1,20),
  ('wheel-shop','WHL-003','Clean and scrape bogie parts','Cleaning','s2009 Shop 8A','BOTH',NULL,1,30),
  ('wheel-shop','WHL-004','Paint bogie parts (2 coats red-oxide zinc chromate primer + 2 coats Black Japan Type B, no paint on bearing surfaces)','Painting','s2009 Shop 8A','BOTH',NULL,1,40),
  ('wheel-shop','WHL-005','Coil spring height / laminated spring camber check (new 190.5/41.3, condemn 180)','Measurement','s2009, Annexure 5','BOTH',NULL,1,50),
  ('wheel-shop','WHL-006','Plain axlebox overhaul: remove packing rolls, check brass (ring test, thickness, 30° arc, clearance 3–5 mm), repack, update PRO plate','Overhaul','Ch. 6','BOTH',NULL,1,60),
  ('wheel-shop','WHL-007','Roller bearing: dismount, protect, send for refurbishment (POH only)','Overhaul','s2009 Shop 8A','POH',NULL,1,70),
  ('wheel-shop','WHL-008','Request USFD axle test (Annexure 6)','Inspection','Annexure 6','BOTH',NULL,1,80),
  ('wheel-shop','WHL-009','Wheel flange/diameter measurement (0.1 mm gauge)','Measurement','Ch. 5, Annexure 5','BOTH',NULL,1,90),
  ('wheel-shop','WHL-010','Press wheel off/on (record pressure on chart)','Pressing','s513','BOTH',NULL,1,100),
  ('wheel-shop','WHL-011','Check wheel gauge 527 +2/−1 at 3 points','Measurement','s513, Annexure 5','BOTH',NULL,1,110),
  ('wheel-shop','WHL-012','Stamp axle end (shop code, date, pressing pressure, axle no., cast no.)','Marking','s513','BOTH',NULL,1,120),
  ('wheel-shop','WHL-013','Reassemble bogie with trammel gauge','Assembly','s2009','BOTH',2,1,130),
  ('wheel-shop','WHL-014','Split pins and greasing','Assembly','s2009','BOTH',NULL,1,140),
  ('wheel-shop','WHL-015','Maintain spare overhauled bogie stock','Stores','s2009','BOTH',NULL,1,150);

-- Machine Shop [ASSUMPTION – to be confirmed by workshop]
INSERT IGNORE INTO sub_work_catalog
  (shop_slug, code, name, work_group, manual_ref, applies_to, is_default, sort_order)
VALUES
  ('machine-shop','MC-001','Turn wheel tread/profile (N11, IS:3073)','Machining','Ch. 5 s509 [ASSUMPTION]','BOTH',1,10),
  ('machine-shop','MC-002','Bore wheel disc (0.305–0.355 mm interference)','Machining','Ch. 5 s510 [ASSUMPTION]','BOTH',1,20),
  ('machine-shop','MC-003','Turn/grind axle journal, shoulder, boss (micrometer 0.01 mm, Ra 0.8/1.6/3.2)','Machining','Ch. 5 s511 [ASSUMPTION]','BOTH',1,30),
  ('machine-shop','MC-004','Machine journal cap, bushes, pins','Machining','Ch. 5 [ASSUMPTION]','BOTH',1,40),
  ('machine-shop','MC-005','Machine centre-pivot parts','Machining','s2009 Shop 8A [ASSUMPTION]','BOTH',1,50);

-- Black Smith Shop [ASSUMPTION – to be confirmed by workshop]
INSERT IGNORE INTO sub_work_catalog
  (shop_slug, code, name, work_group, manual_ref, applies_to, is_default, sort_order)
VALUES
  ('blacksmith','BS-001','Laminated spring repair/set','Springs','s2006 [ASSUMPTION]','BOTH',1,10),
  ('blacksmith','BS-002','Brake rigging: pull rods, floating lever, brake-gear arm','Brake Rigging','s2007 [ASSUMPTION]','BOTH',1,20),
  ('blacksmith','BS-003','Draw gear, draw bars, coupling pins','Draw Gear','s3012 [ASSUMPTION]','BOTH',1,30),
  ('blacksmith','BS-004','Safety chains and hooks','Safety Gear','s2005 [ASSUMPTION]','BOTH',1,40),
  ('blacksmith','BS-005','Hangers, brackets','Fittings','[ASSUMPTION]','BOTH',1,50);

-- Welding / Boiler & Welding – s2009 Shop 8A underframe
INSERT IGNORE INTO sub_work_catalog
  (shop_slug, code, name, work_group, manual_ref, applies_to, is_default, sort_order)
VALUES
  ('welding','WLD-001','Repair underframe cracks/corrosion (IRS Class B2 electrodes)','Underframe','s2009 Shop 8A','BOTH',1,10),
  ('welding','WLD-002','Renew corrosion-resistant sheet (IRS M.41-97)','Underframe','s2009 Shop 8A','BOTH',1,20),
  ('welding','WLD-003','Steel body-frame repair','Body','s2009','BOTH',1,30),
  ('welding','WLD-004','Centre-pivot magnaflux/dye-penetrant test (replace if cracked/worn)','NDT','s2009 Shop 8A','BOTH',1,40),
  ('welding','WLD-005','Confirm roller bearings removed before welding (tick box)','Safety','s2009','BOTH',1,50),
  ('boiler-welding','WLD-001','Repair underframe cracks/corrosion (IRS Class B2 electrodes)','Underframe','s2009 Shop 8A','BOTH',1,10),
  ('boiler-welding','WLD-002','Renew corrosion-resistant sheet (IRS M.41-97)','Underframe','s2009 Shop 8A','BOTH',1,20),
  ('boiler-welding','WLD-003','Steel body-frame repair','Body','s2009','BOTH',1,30),
  ('boiler-welding','WLD-004','Centre-pivot magnaflux/dye-penetrant test','NDT','s2009 Shop 8A','BOTH',1,40),
  ('boiler-welding','WLD-005','Confirm roller bearings removed before welding','Safety','s2009','BOTH',1,50);

-- Carpenter Shop (Shop 8B)
INSERT IGNORE INTO sub_work_catalog
  (shop_slug, code, name, work_group, manual_ref, applies_to, is_default, sort_order)
VALUES
  ('carpenter','CP-001','Roof battens and gutters','Roof','s2010 Shop 8B','BOTH',1,10),
  ('carpenter','CP-002','Splice rotten framing, wood primer','Framing','s2010 Shop 8B','BOTH',1,20),
  ('carpenter','CP-003','Drill 6 mm drain holes in horizontal beams','Framing','s2010 Shop 8B','BOTH',1,30),
  ('carpenter','CP-004','Plane framing flat before panelling','Framing','s2010 Shop 8B','BOTH',1,40),
  ('carpenter','CP-005','Plywood floor (19 mm / 25 mm span)','Floor','s2010 Shop 8B','BOTH',1,50),
  ('carpenter','CP-006','Fit/repair doors, handles, locks, rubber stop','Doors','s2010 Shop 8B','BOTH',1,60),
  ('carpenter','CP-007','Window units: fit, packing, mastic bead, capping','Windows','s2010 Shop 8B','BOTH',1,70),
  ('carpenter','CP-008','Internal panelling and aluminium capping','Interior','s2010 Shop 8B','BOTH',1,80),
  ('carpenter','CP-009','External panels and capping strips (≥ 25 mm, mastic)','Exterior','s2010 Shop 8B','BOTH',1,90),
  ('carpenter','CP-010','Seat frames repair','Seats','s2010 Shop 8B','BOTH',1,100),
  ('carpenter','CP-011','Seating-plan battens under plywood (SSE makes seating plan)','Seats','s2010 Shop 8B','BOTH',1,110),
  ('carpenter','CP-012','Luggage racks','Interior','s2005–s2008','BOTH',1,120);

-- Tin & Copper Smith Shop
INSERT IGNORE INTO sub_work_catalog
  (shop_slug, code, name, work_group, manual_ref, applies_to, is_default, sort_order)
VALUES
  ('tin-copper','TC-001','Water tank: check, flush, refit','Toilet/Plumbing','s2010 Tinsmith','BOTH',1,10),
  ('tin-copper','TC-002','Pipes: seal projections, drip into pan','Toilet/Plumbing','s2010 Tinsmith','BOTH',1,20),
  ('tin-copper','TC-003','Lavatory pan and outlet chute','Toilet/Plumbing','s2010 Tinsmith','BOTH',1,30),
  ('tin-copper','TC-004','Clean and repaint commode chutes','Toilet/Plumbing','s2007 B','BOTH',1,40),
  ('tin-copper','TC-005','Water-system leak test','Toilet/Plumbing','s2010 Tinsmith','BOTH',1,50),
  ('tin-copper','TC-006','Roof sheet fitting [ASSUMPTION]','Roof','[ASSUMPTION]','BOTH',1,60);

-- Electrical / E&C
INSERT IGNORE INTO sub_work_catalog
  (shop_slug, code, name, work_group, manual_ref, applies_to, is_default, sort_order)
VALUES
  ('electrical','EL-001','Train-lighting test','Lighting','s2005–s2008','BOTH',1,10),
  ('electrical','EL-002','Wiring continuity test and re-wire in conduit','Wiring','s2010 Electrical','BOTH',1,20),
  ('electrical','EL-003','Proper connectors (no twisted joints)','Wiring','s2010 Electrical','BOTH',1,30),
  ('electrical','EL-004','Plug-and-jumper connectors (non-heritage coaches)','Wiring','s2010 Electrical','BOTH',1,40),
  ('electrical','EL-005','Light fittings/switches fixing','Lighting','s2010 Electrical','BOTH',1,50),
  ('electrical','EL-006','PA/music system wiring and boxing','Wiring','s2010 Electrical','BOTH',1,60),
  ('electrical','EL-007','Coach-to-coach wiring and bulbs','Wiring','s2010 Electrical','BOTH',1,70);

-- Painting Shop
INSERT IGNORE INTO sub_work_catalog
  (shop_slug, code, name, work_group, manual_ref, applies_to, is_default, sort_order)
VALUES
  ('painting','PNT-001','Exterior Procedure C: clean + primer touch-up','Procedure C','Ch. 11','MOH',1,10),
  ('painting','PNT-002','Procedure C: putty + rub 120/220 + undercoat','Procedure C','Ch. 11','MOH',1,20),
  ('painting','PNT-003','Procedure C: flatten 320 + first finish coat','Procedure C','Ch. 11','MOH',1,30),
  ('painting','PNT-004','Procedure C: flatten 400 + second finish coat','Procedure C','Ch. 11','MOH',1,40),
  ('painting','PNT-005','Procedure C: lettering/lining','Procedure C','Ch. 11, s1107','MOH',1,50),
  ('painting','PNT-006','Exterior Procedure A (heavy POH, 9 stages): strip, primer (25 µm), filler ×2, rub, undercoat, finish ×2, lettering','Procedure A','Ch. 11','POH',1,60),
  ('painting','PNT-007','Interior repaint (only parts that cannot be cleaned)','Interior','Ch. 11','BOTH',1,70),
  ('painting','PNT-008','Seat-frame painting','Interior','s2010 Shop 8B','BOTH',1,80),
  ('painting','PNT-009','Door handles golden yellow, footsteps black, roof silver grey','Colour Scheme','Ch. 11','BOTH',1,90),
  ('painting','PNT-010','Return-date marking (month/year for MOH/POH, s1107)','Marking','s1107','BOTH',1,100);

-- Trimming & Upholstering
INSERT IGNORE INTO sub_work_catalog
  (shop_slug, code, name, work_group, manual_ref, applies_to, is_default, sort_order)
VALUES
  ('trimming','TR-001','Repair seat covers/recover','Seats','s2010 Trimming','BOTH',1,10),
  ('trimming','TR-002','Clean seats (vacuum + upholstery cleaner, 1st class)','Seats','s2010 Trimming','BOTH',1,20),
  ('trimming','TR-003','Check and grease reclining mechanism, tables, bottle holders, pockets','Seats','s2010 Trimming','BOTH',1,30),
  ('trimming','TR-004','Wash cloth covers, carpets, curtains','Cleaning','s2009 QC #11','BOTH',1,40),
  ('trimming','TR-005','Refit seats (after carpentry and interior painting)','Seats','s2010 QC #11','BOTH',1,50);

-- C&W / TDH Running Shed – shed examinations
INSERT IGNORE INTO sub_work_catalog
  (shop_slug, code, name, work_group, manual_ref, applies_to, is_default, sort_order)
VALUES
  ('cw-tdh-shed','SH-001','Daily Rake Examination (s3003) – 2 technicians × 5 min/coach','Daily','s2005, s3003','SHED',1,10),
  ('cw-tdh-shed','SH-002','Schedule A (s3004) – 3 technicians × 30 min/coach','Schedule A','s2006, s3004','SHED',NULL,1,20),
  ('cw-tdh-shed','SH-003','Schedule B (s3005) – 3 technicians × 4 h/coach','Schedule B','s2007, s3005','SHED',NULL,1,30),
  ('cw-tdh-shed','SH-004','Schedule C (s3006) – 6 technicians × 4 h/coach – VITAL SAFETY','Schedule C','s2008, s3006','SHED',NULL,1,40),
  ('cw-tdh-shed','SH-005','Single Car Air Brake Test (s3010, s4009–4013)','Air Brake','Annexure 4, s3010','SHED',NULL,1,50),
  ('cw-tdh-shed','SH-006','Weekly Clean (s3002, 9 rows)','Cleaning','s3002, s1005','SHED',NULL,1,60),
  ('cw-tdh-shed','SH-007','Issue Manual Brake Certificate (s3008) to Guard/ASM','Certificate','s3008','SHED',NULL,1,70),
  ('cw-tdh-shed','SH-008','Issue Air Brake Certificate (s3007, air-braked rakes only)','Certificate','s3007','SHED',NULL,1,80);

-- Motor / Erecting / Admin & Stores: start empty (SSE builds the list)
-- No INSERT needed – these shops start with zero catalog rows by design.
