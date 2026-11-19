
CREATE DATABASE IF NOT EXISTS heritagex;
USE heritagex;

-- Drop existing tables and views in reverse dependency order for a clean sync
SET FOREIGN_KEY_CHECKS = 0;
DROP VIEW IF EXISTS v_coach_maintenance_history;
DROP VIEW IF EXISTS v_heritage_fleet_summary;
DROP VIEW IF EXISTS v_maintenance_summary;
DROP VIEW IF EXISTS v_maintenance_turnaround;
DROP VIEW IF EXISTS v_shop_workload;
DROP VIEW IF EXISTS v_fleet_availability;
DROP TABLE IF EXISTS visit_signatures;
DROP TABLE IF EXISTS workshop_visits;
DROP TABLE IF EXISTS coach_defects;
DROP TABLE IF EXISTS coach_examinations;
DROP TABLE IF EXISTS coach_shop_assignments;
DROP TABLE IF EXISTS work_calendars;
DROP TABLE IF EXISTS inter_shop_memo_logs;
DROP TABLE IF EXISTS inter_shop_memos;
DROP TABLE IF EXISTS coach_shop_workers;
DROP TABLE IF EXISTS user_otps;
DROP TABLE IF EXISTS poh_defects;
DROP TABLE IF EXISTS poh_checklist_items;
DROP TABLE IF EXISTS poh_inspections;
DROP TABLE IF EXISTS poh_checklist_templates;
DROP TABLE IF EXISTS maintenance_logs;
DROP TABLE IF EXISTS coach_status_audit;
DROP TABLE IF EXISTS coach_shop_employees;
DROP TABLE IF EXISTS coach_shops;
DROP TABLE IF EXISTS sses;
DROP TABLE IF EXISTS coach_maintenance_logs;
DROP TABLE IF EXISTS coaches;
DROP TABLE IF EXISTS employees;
SET FOREIGN_KEY_CHECKS = 1;

-- Employees / Staff table
CREATE TABLE IF NOT EXISTS employees (
  id INT AUTO_INCREMENT PRIMARY KEY,
  employee_id VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  phone VARCHAR(20) NULL,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'SSE',
  section VARCHAR(100) NOT NULL,
  shop_slug VARCHAR(50) NULL,
  designation VARCHAR(100) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_by_id INT NULL,
  must_change_password TINYINT(1) NOT NULL DEFAULT 0,
  pwd_changed_at BIGINT NULL,
  active_section VARCHAR(20) NOT NULL DEFAULT 'workshop',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- User OTPs for Passwordless / OTP Login
CREATE TABLE IF NOT EXISTS user_otps (
  id INT AUTO_INCREMENT PRIMARY KEY,
  identifier VARCHAR(255) NOT NULL,
  otp VARCHAR(6) NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Coaches table
CREATE TABLE IF NOT EXISTS coaches (
  id INT AUTO_INCREMENT PRIMARY KEY,
  coach_number VARCHAR(50) NOT NULL UNIQUE,
  coach_type VARCHAR(50) NOT NULL,
  built_year INT NOT NULL,
  built_at VARCHAR(100) NULL,
  brake_type VARCHAR(50) NULL,
  bearing_type VARCHAR(50) NULL,
  seating_capacity INT NULL,
  is_heritage TINYINT(1) NOT NULL DEFAULT 1,
  status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
  notes TEXT NULL,
  current_section VARCHAR(100) DEFAULT 'Carriage & Wagon',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Maintenance logs / Work orders table
CREATE TABLE IF NOT EXISTS maintenance_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  coach_id INT NOT NULL,
  section VARCHAR(100) DEFAULT 'Carriage & Wagon',
  description TEXT NOT NULL,
  status VARCHAR(50) DEFAULT 'Pending',
  priority ENUM('Low', 'Medium', 'High', 'Critical') DEFAULT 'Medium',
  cost DECIMAL(10, 2) DEFAULT 0.00,
  remarks TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (coach_id) REFERENCES coaches(id) ON DELETE CASCADE
);

-- Fleet availability view
CREATE OR REPLACE VIEW v_fleet_availability AS
SELECT 
  c.id AS coach_id,
  c.coach_number,
  c.coach_type,
  c.built_year,
  c.built_at,
  c.brake_type,
  c.bearing_type,
  c.seating_capacity,
  c.is_heritage,
  c.status,
  c.notes,
  c.current_section,
  CASE 
    WHEN c.status LIKE 'STATIC_RESTAURANT%' THEN c.status
    WHEN EXISTS (
      SELECT 1 FROM maintenance_logs m 
      WHERE m.coach_id = c.id AND m.status IN ('In Progress', 'Pending', 'Under Inspection')
    ) THEN 'Under Maintenance'
    ELSE 'Available'
  END AS availability_status
FROM coaches c;

INSERT INTO employees (employee_id, name, email, phone, password, role, section)
VALUES 
  ('SSE-CW-101', 'Rajesh Kumar (SSE C&W)', 'rajesh.cw@heritagex.rail', '9876543210', '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'SSE', 'Carriage & Wagon'),
  ('SSE-CW-TEST', 'SSE C&W (Tester)', 'sse.cw@heritagex.com', '9876543211', '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'SSE', 'Carriage & Wagon'),
  ('SSE-ELEC-102', 'Amit Sharma (SSE Electrical)', 'amit.elec@heritagex.rail', '9876543220', '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'SSE', 'Electrical'),
  ('SSE-ELEC-TEST', 'SSE Electrical (Tester)', 'sse.elec@heritagex.com', '9876543221', '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'SSE', 'Electrical'),
  ('SSE-MECH-103', 'Vikas Verma (SSE Mechanical)', 'vikas.mech@heritagex.rail', '9876543230', '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'SSE', 'Mechanical'),
  ('SSE-MECH-TEST', 'SSE Mechanical (Tester)', 'sse.mech@heritagex.com', '9876543231', '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'SSE', 'Mechanical'),
  ('ADMIN-001', 'Workshop In-Charge (Admin)', 'admin@heritagex.com', '9876543299', '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'ADMIN', 'Carriage & Wagon')
ON DUPLICATE KEY UPDATE 
  name = VALUES(name),
  phone = VALUES(phone),
  password = VALUES(password),
  role = VALUES(role),
  section = VALUES(section);


INSERT INTO coaches (id, coach_number, coach_type, built_year, built_at, brake_type, bearing_type, seating_capacity, is_heritage, status, notes, current_section)
VALUES
  (1, '26', 'FCZ', 1968, 'GKP', 'SCREW', 'BRASS', 18, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (2, '27', 'FCZ', 1989, 'JUDH', 'SCREW', 'ROLLER', 18, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (3, '28', 'FCZ', 1967, 'GKP', 'FOOT', 'BRASS', 17, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (4, '71', 'CZAC-VS', 1968, 'GKP/MYSS', 'AIR+SCREW', 'ROLLER', 15, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (5, '86', 'FCZ', 2001, 'MYSS', 'AIR+SCREW', 'ROLLER', 30, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (6, '104', 'FCZ', 1989, 'JUDH', 'FOOT', 'BRASS', 16, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (7, '105', 'FCZ', 1989, 'JUDH', 'SCREW', 'ROLLER', 15, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (8, '106', 'SR', 1989, 'JUDH', 'SCREW', 'BRASS', 21, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (9, '108', 'FCZ', 1989, 'JUDH/MYSS', 'AIR+SCREW', 'ROLLER', 30, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (10, '109', 'FCZ', 1990, 'JUDH', 'FOOT', 'BRASS', 28, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (11, '111', 'FCZ', 1990, 'JUDH', 'FOOT', 'BRASS', 28, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (12, '112', 'FCZ', 1990, 'JUDH', 'AIR+FOOT', 'BRASS', 18, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (13, '113', 'FCZ', 1990, 'JUDH', 'AIR+FOOT', 'BRASS', 18, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (14, '114', 'FCZ', 1990, 'JUDH', 'SCREW', 'ROLLER', 30, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (15, '115', 'S', 1990, 'JUDH', 'AIR+FOOT', 'BRASS', 35, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (16, '116', 'FR', 1990, 'JUDH/MYSS', 'AIR+SCREW', 'ROLLER', 18, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (17, '117', 'FCZ', 1991, 'JUDH', 'SCREW', 'BRASS', 26, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (18, '118', 'FCZ', 1991, 'JUDH/KLK', 'SCREW', 'ROLLER', 18, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (19, '119', 'S', 1991, 'JUDH', 'AIR+FOOT', 'BRASS', 34, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (20, '120', 'FCZ', 1991, 'JUDH', 'AIR+FOOT', 'BRASS', 16, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (21, '121', 'FCZ', 1991, 'JUDH', 'AIR+FOOT', 'BRASS', 16, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (22, '122', 'FCZ-VS', 2001, 'MYSS', 'AIR+SCREW', 'ROLLER', 30, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (23, '126', 'FCZ', 2015, 'KWV', 'AIR+SCREW', 'ROLLER', 30, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (24, '128', 'FCZ', 2015, 'KWV', 'AIR+SCREW', 'ROLLER', 30, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (25, '146', 'FR', 1968, 'GKP', 'AIR+SCREW', 'ROLLER', 12, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (26, '147', 'LR', 1968, 'GKP', 'SCREW', 'BRASS', 0, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (27, '149', 'CDR', 1968, 'GKP/NGP', 'SCREW', 'BRASS', 12, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (28, '151', 'SR', 1968, 'GKP', 'AIR+SCREW', 'BRASS', 26, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (29, '152', 'LR', 1968, 'GKP', 'SCREW', 'BRASS', 0, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (30, '153', 'SR', 1967, 'GKP', 'SCREW', 'BRASS', 22, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (31, '154', 'SR', 1968, 'GKP', 'SCREW', 'BRASS', 18, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (32, '155', 'SR', 1968, 'GKP', 'AIR+SCREW', 'BRASS', 26, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (33, '157', 'FR', 1967, 'GKP', 'AIR+SCREW', 'BRASS', 15, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (34, '158', 'FR', 2001, 'MYSS', 'AIR+SCREW', 'BRASS', 18, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (35, '162', 'FCZ', 2000, 'KLK', 'AIR+FOOT', 'ROLLER', 19, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (36, '164', 'FCZ', 2003, 'KLK', 'AIR+FOOT', 'BRASS', 19, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (37, '601', 'CZAC-VS', 2007, 'KWV', 'AIR+SCREW', 'ROLLER', 15, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (38, '0602', 'FCZ-VS', 2007, 'KWV', 'AIR+SCREW', 'ROLLER', 30, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (39, '603', 'FCZ-VS', 2007, 'KWV', 'AIR+SCREW', 'ROLLER', 30, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (40, '604', 'FCZ', 2007, 'KWV', 'AIR+SCREW', 'ROLLER', 18, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (41, '605', 'FCZ-VS', 2007, 'KWV', 'AIR+SCREW', 'ROLLER', 30, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (42, '0801', 'FCZ-VS', 2009, 'KWV', 'AIR+SCREW', 'ROLLER', 30, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (43, '0802', 'CDR-G', 2009, 'KWV', 'AIR+SCREW', 'ROLLER', 8, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (44, '803', 'FCZ-VS', 2009, 'KWV', 'AIR+SCREW', 'ROLLER', 30, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (45, '0804', 'CDR-G', 2009, 'KWV', 'AIR+SCREW', 'ROLLER', 8, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (46, '0805', 'FCZ-VS', 2009, 'KWV', 'AIR+SCREW', 'ROLLER', 30, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (47, '0807', 'CZAC', 2009, 'KWV', 'AIR+SCREW', 'ROLLER', 15, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (48, '0808', 'FCZ-VS', 2009, 'KWV', NULL, 'ROLLER', 30, 0, 'ACTIVE', 'Brake type blank on board - confirm', 'Carriage & Wagon'),
  (49, '0809', 'CZAC-VS', 2009, 'KWV', 'AIR+SCREW', 'ROLLER', 15, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (50, '0810', 'CZAC-VS', 2009, 'KWV', 'AIR+SCREW', 'ROLLER', 15, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (51, '903', 'CZAC-VS', 2009, 'KWV', 'AIR+SCREW', 'ROLLER', 15, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (52, '0904', 'CZAC-VS', 2009, 'KWV', 'AIR+SCREW', 'ROLLER', 15, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (53, '0905', 'FCZ-VS', 2011, 'KWV', 'AIR+SCREW', 'ROLLER', 30, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (54, '0906', 'CZAC', 2012, 'KWV', 'AIR+SCREW', 'ROLLER', 15, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (55, '907', 'FCZ-VS', 2012, 'KWV', 'AIR+SCREW', 'ROLLER', 30, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (56, '908', 'CZAC', 2012, 'KWV', 'AIR+SCREW', 'ROLLER', 15, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (57, '921', 'FCZ-VS', 2015, 'KWV', 'AIR+SCREW', 'ROLLER', 30, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (58, '922', 'FCZ-VS', 2015, 'KWV', 'AIR+SCREW', 'ROLLER', 30, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (59, '923', 'FCZ-VS', 2015, 'KWV', 'AIR+SCREW', 'ROLLER', 30, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (60, '924', 'FCZ-VS', 2015, 'KWV', 'AIR+SCREW', 'ROLLER', 30, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (61, '925', 'CZAC', 2015, 'KWV', 'AIR+SCREW', 'ROLLER', 15, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (62, '927', 'CZAC', 2015, 'KWV', 'AIR+SCREW', 'ROLLER', 15, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (63, '1906', 'FCZ-VS', 2012, 'KWV', 'AIR+SCREW', 'ROLLER', 30, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (64, '1907', 'CZAC', 2012, 'KWV', 'AIR+SCREW', 'ROLLER', 15, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (65, '1908', 'CDR', 2012, 'KWV', 'AIR+SCREW', 'ROLLER', 14, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (66, '1909', 'FCZ-VS', 2012, 'KWV', 'AIR+SCREW', 'ROLLER', 30, 0, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (67, '14', 'FH', 1943, 'TDH', 'FOOT', 'ROLLER', 11, 1, 'ACTIVE', NULL, 'Carriage & Wagon'),
  (68, '124', 'RA', 1917, 'TDH', 'FOOT', 'BRASS', NULL, 1, 'ACTIVE', 'Seating shown as SOFA', 'Carriage & Wagon'),
  (69, '160', 'FCZ', 2000, 'KLK', NULL, NULL, NULL, 0, 'STATIC_RESTAURANT_NJP', NULL, 'Carriage & Wagon'),
  (70, '163', 'FCZ', 2003, 'KLK', NULL, NULL, NULL, 0, 'STATIC_RESTAURANT_NJP', NULL, 'Carriage & Wagon'),
  (71, '102', 'FCZ', 2000, 'KLK', NULL, NULL, NULL, 0, 'STATIC_RESTAURANT_DJ', NULL, 'Carriage & Wagon'),
  (72, '806', 'FCZ', 2009, 'KWV', NULL, NULL, NULL, 0, 'STATIC_RESTAURANT_DJ', NULL, 'Carriage & Wagon')
ON DUPLICATE KEY UPDATE 
  coach_type = VALUES(coach_type),
  built_year = VALUES(built_year),
  built_at = VALUES(built_at),
  brake_type = VALUES(brake_type),
  bearing_type = VALUES(bearing_type),
  seating_capacity = VALUES(seating_capacity),
  is_heritage = VALUES(is_heritage),
  status = VALUES(status),
  notes = VALUES(notes);


INSERT INTO maintenance_logs (id, coach_id, section, description, status, priority, cost, remarks)
VALUES
  (1, 1, 'Carriage & Wagon', 'Bogie frame crack inspection and wheel profile lathe overhaul', 'In Progress', 'Critical', 15000.00, 'Sent to pit line 2 for ultrasonic axle testing'),
  (2, 2, 'Carriage & Wagon', 'Periodic Overhaul (POH) - Teakwood panel polishing and vestibule rubber check', 'Pending', 'High', 8500.00, 'Awaiting delivery of brass fittings'),
  (3, 3, 'Electrical', 'Alternator battery charging check and roof chandelier rewiring', 'In Progress', 'High', 6200.00, 'Inverter load testing under progress')
ON DUPLICATE KEY UPDATE description = VALUES(description);

-- Drop table if exists for clean sync
-- Coach Shop Workers / Technicians supervised by SSE
CREATE TABLE IF NOT EXISTS coach_shop_workers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  employee_id VARCHAR(50) NOT NULL UNIQUE,
  ticket_no VARCHAR(20) NULL,
  name VARCHAR(100) NOT NULL,
  designation VARCHAR(100) NOT NULL,
  shop_code VARCHAR(50) NOT NULL,
  shop_name VARCHAR(100) NOT NULL,
  sub_section VARCHAR(100) NULL,
  section VARCHAR(100) NOT NULL DEFAULT 'Carriage & Wagon',
  sse_id INT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'Active',
  assigned_task TEXT NULL,
  assigned_coach_id INT NULL,
  assigned_work_order_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (sse_id) REFERENCES employees(id) ON DELETE SET NULL,
  FOREIGN KEY (assigned_coach_id) REFERENCES coaches(id) ON DELETE SET NULL,
  FOREIGN KEY (assigned_work_order_id) REFERENCES maintenance_logs(id) ON DELETE SET NULL
);

INSERT INTO coach_shop_workers (employee_id, ticket_no, name, designation, shop_code, shop_name, sub_section, section, sse_id, status, assigned_task)
VALUES
  ('12901429164', '357', 'Sri Gopal Bhujel', 'Sr.Tech.', '0516022', 'Black Smith Shop', 'Manufacturing, repair & Spring Section (Carriage)', 'Carriage & Wagon', 1, 'Active', 'Spring camber testing and bolster leaf repair'),
  ('12905005255', '149', 'Sri Jitendra Rai', 'Sr.Tech.', '0516023', 'Machine Shop', 'Manufacturing, Machining (Carriage)', 'Carriage & Wagon', 1, 'Active', 'Axle box brass bearing facing and boring'),
  ('12929800725', '339', 'Sri Kundan Majhi', 'Tech.Gr.III', '0516023', 'Machine Shop', 'Manufacturing, Machining (Carriage)', 'Carriage & Wagon', 1, 'Active', 'Brake beam pin and bush lathe turning'),
  ('12929801127', NULL, 'Rohit Saxena', 'Tech 3', '0516023', 'Machine Shop', 'Manufacturing, Machining (Carriage)', 'Carriage & Wagon', 1, 'Active', NULL),
  ('129NP001074', '351', 'Sri Anmol Kr. Singh', 'Tech. Gr. I', '0516033', 'Tin & Copper Smith Shop', NULL, 'Carriage & Wagon', 1, 'Active', 'Roof water tank copper piping soldering and leak test'),
  ('1292980422', NULL, 'Vikas Kumar', 'Tech Gr. III', '0516033', 'Tin & Copper Smith Shop', NULL, 'Carriage & Wagon', 1, 'Active', NULL),
  ('12829800862', '303', 'Sri Prashant Kumar Paswan', 'Tech Gr. I', '0516035', 'Welding Shop', NULL, 'Carriage & Wagon', 1, 'Active', 'Underframe headstock and bogie transom weld repair'),
  ('12929801101', NULL, 'Hoshanna Lakra', 'Tech III', '0516018', 'Trimming & Upholstering', NULL, 'Carriage & Wagon', 1, 'Active', 'Saloon sofa cushion re-padding and rexine replacement'),
  ('129CW-371', '371', 'Manju Oraon', 'Sr. Tech', '0516018', 'Trimming & Upholstering', NULL, 'Carriage & Wagon', 1, 'Active', 'Heritage dining car window curtain and seat upholstery'),
  ('129CW-KKC', NULL, 'Kishor Kumar Chettri', 'M M Tech Gr. I', '0516039', 'Motor Shop', NULL, 'Carriage & Wagon', 1, 'Active', NULL),
  ('00829801189', '355', 'Shivraj Paswan', 'Assistant/WS', '0516040', 'PCO', NULL, 'Carriage & Wagon', 1, 'Active', 'Shop progress card logging and job order routing'),
  ('129CW-37', '37', 'Pratikcha Chettri', 'Tech iiiSS', '0516040', 'PCO', NULL, 'Carriage & Wagon', 1, 'Active', NULL)
ON DUPLICATE KEY UPDATE
  ticket_no = VALUES(ticket_no),
  name = VALUES(name),
  designation = VALUES(designation),
  shop_code = VALUES(shop_code),
  shop_name = VALUES(shop_name),
  sub_section = VALUES(sub_section),
  section = VALUES(section),
  sse_id = VALUES(sse_id),
  status = VALUES(status),
  assigned_task = VALUES(assigned_task);


CREATE TABLE IF NOT EXISTS poh_checklist_templates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category VARCHAR(100) NOT NULL,
  component VARCHAR(100) NOT NULL,
  check_point TEXT NOT NULL,
  standard_criteria TEXT NOT NULL,
  display_order INT DEFAULT 0
);


CREATE TABLE IF NOT EXISTS poh_inspections (
  id INT AUTO_INCREMENT PRIMARY KEY,
  coach_id INT NOT NULL,
  inspector_id INT NOT NULL,
  inspection_type VARCHAR(50) DEFAULT 'POH',
  workshop_bay VARCHAR(100) NOT NULL,
  status VARCHAR(50) DEFAULT 'Draft',
  overall_verdict VARCHAR(50) DEFAULT 'Under Inspection',
  inspection_date DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (coach_id) REFERENCES coaches(id) ON DELETE CASCADE,
  FOREIGN KEY (inspector_id) REFERENCES employees(id) ON DELETE RESTRICT
);


CREATE TABLE IF NOT EXISTS poh_checklist_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  inspection_id INT NOT NULL,
  template_id INT NULL,
  component VARCHAR(100) NOT NULL,
  status VARCHAR(20) NOT NULL, 
  remarks TEXT NULL,
  FOREIGN KEY (inspection_id) REFERENCES poh_inspections(id) ON DELETE CASCADE
);


CREATE TABLE IF NOT EXISTS poh_defects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  inspection_id INT NOT NULL,
  component VARCHAR(100) NOT NULL,
  defect_description TEXT NOT NULL,
  severity ENUM('Minor', 'Major', 'Critical') DEFAULT 'Major',
  photo_url TEXT NULL,
  corrective_action TEXT NULL,
  status VARCHAR(50) DEFAULT 'Identified',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (inspection_id) REFERENCES poh_inspections(id) ON DELETE CASCADE
);


INSERT INTO poh_checklist_templates (id, category, component, check_point, standard_criteria, display_order)
VALUES
  (1, 'Coach Body & Shell', 'Window Frames & Glass', 'Inspect glass panes, rubber beading condition, shutter latches, and window louvers', 'No cracks, weather-tight seal, smooth sliding', 1),
  (2, 'Coach Body & Shell', 'Coach Body Panels', 'Inspect exterior metal/teakwood panels for corrosion, dents, or rot', 'Zero rust perforation, exterior varnish intact', 2),
  (3, 'Coach Body & Shell', 'Roof & Water Gutters', 'Water spray test for roof leakage, check gutter drain pipes for blockage', 'Completely leak-free under high-pressure water test', 3),
  (4, 'Underframe & Suspension', 'Suspension Springs', 'Measure bolster spring free height; inspect for cracks or coil tilt', 'Spring height within ±3mm tolerance; no cracks', 4),
  (5, 'Underframe & Suspension', 'Shock Absorbers / Dampers', 'Inspect hydraulic dampers for oil leakage and mounting bush wear', 'No oil seepage; mounting bushes tight', 5),
  (6, 'Underframe & Suspension', 'Bogie Frame & Transom', 'Visual and ultrasonic inspection of bogie welds, side frames, and center pivot', 'Zero structural cracks; pivot liner wear within limit', 6),
  (7, 'Wheelset & Axle', 'Wheel Profile & Flange', 'Measure wheel tread diameter, flange thickness, and root radius using tyre gauge', 'Flange thickness >= 25mm; zero flat spots or shelling', 7),
  (8, 'Wheelset & Axle', 'Axle Ultrasonic Test', 'Conduct Ultrasonic Testing (UST) of the entire axle body and wheel seat', 'Certified crack-free; UST testing logged with certification', 8),
  (9, 'Air Brake System', 'Brake Cylinders & Piston', 'Measure piston stroke under full service application; check cylinder seal leakage', 'Piston stroke between 100mm - 130mm; zero pressure drop', 9),
  (10, 'Air Brake System', 'Brake Blocks & Shoes', 'Measure brake shoe composite thickness and check brake beam alignment', 'Brake shoe thickness >= 10mm; shoes centered over wheel', 10),
  (11, 'Draft & Buffing Gear', 'Buffer Plungers & Face', 'Measure buffer projection from headstock and inspect buffer face wear', 'Buffer projection 600mm - 635mm; buffer face lubricated', 11),
  (12, 'Draft & Buffing Gear', 'Screw Coupling & Draw Hook', 'Inspect screw coupling thread wear, draw hook trunnion, and draft springs', 'Coupling threads smooth without distortion; spring intact', 12),
  (13, 'Electrical & Lighting', 'Alternator & V-Belts', 'Inspect alternator pulley alignment, V-belt tension, and terminal connection box', 'Proper belt tension (no slipping); bracket bolts torqued', 13),
  (14, 'Electrical & Lighting', 'Emergency Lighting & Wiring', 'Test passenger lights, emergency lighting inverter, and chassis earthing', 'All lights functional; insulation resistance > 2 Megaohms', 14),
  (15, 'Heritage Interior & Safety', 'Teakwood Interior & Brasswork', 'Check condition of heritage wooden paneling, ceiling mouldings, and brass fittings', 'Polished, free from termite/decay damage, securely fastened', 15),
  (16, 'Heritage Interior & Safety', 'Fire Safety Equipment', 'Inspect fire extinguisher pressure gauges, seal, and refilling validity date', 'Gauge in green zone; valid hydrostatic pressure test tag', 16)
ON DUPLICATE KEY UPDATE check_point = VALUES(check_point);

-- ========================================================
-- Inter-Shop Memos & Internal Chaining Transfer System
-- ========================================================
CREATE TABLE IF NOT EXISTS inter_shop_memos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  memo_number VARCHAR(50) NOT NULL UNIQUE,
  parent_memo_id INT NULL,
  coach_id INT NOT NULL,
  sender_shop_code VARCHAR(50) NOT NULL,
  sender_shop_name VARCHAR(100) NOT NULL,
  sender_sse_id INT NULL,
  receiver_shop_code VARCHAR(50) NOT NULL,
  receiver_shop_name VARCHAR(100) NOT NULL,
  component_name VARCHAR(100) NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  work_required TEXT NOT NULL,
  priority ENUM('Low', 'Medium', 'High', 'Critical') DEFAULT 'Medium',
  status VARCHAR(50) DEFAULT 'Dispatched',
  assigned_worker_id INT NULL,
  forward_reason TEXT NULL,
  remarks TEXT NULL,
  defect_id INT NULL,
  received_at TIMESTAMP NULL,
  completed_at TIMESTAMP NULL,
  returned_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (parent_memo_id) REFERENCES inter_shop_memos(id) ON DELETE SET NULL,
  FOREIGN KEY (coach_id) REFERENCES coaches(id) ON DELETE CASCADE,
  FOREIGN KEY (sender_sse_id) REFERENCES employees(id) ON DELETE SET NULL,
  FOREIGN KEY (assigned_worker_id) REFERENCES coach_shop_workers(id) ON DELETE SET NULL
);

-- Inter-Shop Memo Audit Trail / History Logs
CREATE TABLE IF NOT EXISTS inter_shop_memo_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  memo_id INT NOT NULL,
  action VARCHAR(50) NOT NULL,
  performed_by_id INT NULL,
  shop_code VARCHAR(50) NULL,
  shop_name VARCHAR(100) NULL,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (memo_id) REFERENCES inter_shop_memos(id) ON DELETE CASCADE,
  FOREIGN KEY (performed_by_id) REFERENCES employees(id) ON DELETE SET NULL
);

-- Seed Initial Inter-Shop Memos demonstrating C&W -> Painting -> Welding Chaining
INSERT INTO inter_shop_memos (
  id, memo_number, parent_memo_id, coach_id, sender_shop_code, sender_shop_name, sender_sse_id,
  receiver_shop_code, receiver_shop_name, component_name, quantity, work_required, priority, status, assigned_worker_id, forward_reason, remarks
) VALUES
  (1, 'MEMO-20261026-0001', NULL, 1, '0516040', 'Carriage & Wagon Depot', 1, '0516030', 'Painting Shop', 'Body Exterior Panels & Window Louvers', 2, 'Surface rust removal, primer application, and heritage polyurethane coating', 'High', 'In Progress', NULL, NULL, 'Initial dispatch from C&W inspection'),
  (2, 'MEMO-20261026-0002', 1, 1, '0516030', 'Painting Shop', 1, '0516035', 'Welding Shop', 'Side Panel Mounting Bracket', 2, 'MIG weld crack repair and bracket reinforcement before repaint', 'High', 'Dispatched', 7, 'Cracks detected beneath paint blister during surface prep in Painting Shop', 'Forwarded internally from Painting Shop')
ON DUPLICATE KEY UPDATE memo_number = VALUES(memo_number);

INSERT INTO inter_shop_memo_logs (memo_id, action, performed_by_id, shop_code, shop_name, notes)
VALUES
  (1, 'Dispatched', 1, '0516040', 'Carriage & Wagon Depot', 'Memo created and dispatched to Painting Shop'),
  (1, 'Received', 1, '0516030', 'Painting Shop', 'Physical component received at Painting Bay 2'),
  (1, 'Forwarded', 1, '0516030', 'Painting Shop', 'Defect identified during surface prep. Sub-memo forwarded to Welding Shop'),
  (2, 'Dispatched', 1, '0516030', 'Painting Shop', 'Sub-memo created for crack weld repair');


-- ========================================================
-- C&W workflow: working calendar, coach holding, examinations,
-- defects, MOH/POH incoming-outgoing register and signatures
-- ========================================================
CREATE TABLE IF NOT EXISTS work_calendars (
  id INT AUTO_INCREMENT PRIMARY KEY,
  month_key VARCHAR(7) NOT NULL UNIQUE,
  year INT NOT NULL,
  month INT NOT NULL,
  weekly_off VARCHAR(40) NOT NULL DEFAULT '[0]',
  holidays TEXT NULL,
  file_json TEXT NULL,
  published_by_id INT NULL,
  published_by_name VARCHAR(100) NULL,
  published_by_role VARCHAR(30) NULL,
  published_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS coach_shop_assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  coach_id INT NOT NULL,
  shop_slug VARCHAR(50) NOT NULL,
  category VARCHAR(20) NOT NULL DEFAULT 'Repair',
  arrival_date CHAR(10) NOT NULL,
  job TEXT NULL,
  job_status VARCHAR(20) NOT NULL DEFAULT 'Pending',
  remarks TEXT NULL,
  steps LONGTEXT NULL,
  visit_id INT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Active',
  received_by VARCHAR(100) NULL,
  released_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (coach_id) REFERENCES coaches(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS workshop_visits (
  id INT AUTO_INCREMENT PRIMARY KEY,
  visit_no VARCHAR(30) NOT NULL UNIQUE,
  coach_id INT NOT NULL,
  visit_type VARCHAR(10) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'AWAITING_GATE_IN',
  arrival_date CHAR(10) NOT NULL,
  accepted_on CHAR(10) NULL,
  target_date CHAR(10) NULL,
  allowance_days INT NULL,
  completed_on CHAR(10) NULL,
  opened_by_id INT NULL,
  opened_by_name VARCHAR(100) NULL,
  remarks TEXT NULL,
  incoming_sheet LONGTEXT NULL,
  outgoing_sheet LONGTEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (coach_id) REFERENCES coaches(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS visit_signatures (
  id INT AUTO_INCREMENT PRIMARY KEY,
  visit_id INT NOT NULL,
  step_key VARCHAR(30) NOT NULL,
  role VARCHAR(30) NOT NULL,
  signer_id INT NOT NULL,
  signer_name VARCHAR(100) NOT NULL,
  signer_employee_id VARCHAR(50) NOT NULL,
  signed_at VARCHAR(40) NOT NULL,
  remarks TEXT NULL,
  payload_hash CHAR(64) NOT NULL,
  prev_hash CHAR(64) NOT NULL,
  signature_hash CHAR(64) NOT NULL,
  UNIQUE KEY uq_visit_step (visit_id, step_key),
  FOREIGN KEY (visit_id) REFERENCES workshop_visits(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS coach_examinations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sheet_no VARCHAR(40) NOT NULL UNIQUE,
  coach_id INT NOT NULL,
  schedule VARCHAR(10) NOT NULL,
  examined_on CHAR(10) NOT NULL,
  shop_slug VARCHAR(50) NOT NULL,
  shop_name VARCHAR(100) NOT NULL,
  examiner_id INT NULL,
  examiner_name VARCHAR(100) NOT NULL,
  examiner_role VARCHAR(30) NOT NULL,
  fit TINYINT(1) NOT NULL DEFAULT 1,
  defects_count INT NOT NULL DEFAULT 0,
  remarks TEXT NULL,
  sections LONGTEXT NULL,
  visit_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (coach_id) REFERENCES coaches(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS coach_defects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  coach_id INT NOT NULL,
  examination_id INT NULL,
  visit_id INT NULL,
  schedule VARCHAR(10) NULL,
  section_title VARCHAR(255) NULL,
  item_text TEXT NULL,
  description TEXT NOT NULL,
  severity VARCHAR(10) NOT NULL DEFAULT 'Major',
  raised_by_id INT NULL,
  raised_by_name VARCHAR(100) NULL,
  raised_shop_slug VARCHAR(50) NULL,
  assigned_shop_slug VARCHAR(50) NOT NULL,
  assigned_shop_code VARCHAR(50) NOT NULL,
  assigned_shop_name VARCHAR(100) NOT NULL,
  memo_id INT NULL,
  memo_number VARCHAR(50) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Memo sent',
  rectified_at TIMESTAMP NULL,
  rectified_by VARCHAR(100) NULL,
  rectification_remarks TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (coach_id) REFERENCES coaches(id) ON DELETE CASCADE
);

INSERT INTO employees (employee_id, name, email, phone, password, role, section, shop_slug)
VALUES
  ('IC-TDH-001', 'IC/TDH (Workshop In-Charge)', 'ic-tdh-001@heritagex.rail', NULL, '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'IC_TDH', 'Workshop', 'administration'),
  ('SSE-CWSHED-001', 'SSE C&W/TDH (Running Shed)', 'sse-cwshed-001@heritagex.rail', NULL, '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'SSE_CW_SHED', 'Carriage & Wagon', 'cw-tdh-shed'),
  ('SSE-CWWS-001', 'SSE C&W/WS/TDH (Workshop)', 'sse-cwws-001@heritagex.rail', NULL, '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'SSE_CW_WS', 'Carriage & Wagon', 'carriage-wagon'),
  ('PCO-TDH-001', 'SSE/PCO/WS/TDH', 'pco-tdh-001@heritagex.rail', NULL, '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'PCO', 'Planning & Control', 'pco'),
  ('RPF-TDH-001', 'RPF Gate Duty (Tindharia)', 'rpf-tdh-001@heritagex.rail', NULL, '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'RPF', 'Security', 'rpf'),
  ('DME-001', 'DME / Workshop Head', 'dme-001@heritagex.rail', NULL, '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'DME', 'Mechanical', 'administration'),
  ('AME-001', 'AME', 'ame-001@heritagex.rail', NULL, '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'AME', 'Mechanical', 'administration'),
  ('DHR-Director', 'Rishav Chaudhary', 'director@dhr.in', NULL, '$2b$10$FEJvDiyB/Ml9.cJnBweF3OkXWnDuwHTXCW4Rx7/mza2TgQ9tGE2h2', 'DIRECTOR', 'Administration', 'administration'),
  ('SSE-MS-001', 'SSE Machine Shop', 'sse-ms-001@heritagex.rail', NULL, '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'SSE', 'Machine Shop', 'machine-shop'),
  ('SSE-BS-001', 'SSE Black Smith Shop', 'sse-bs-001@heritagex.rail', NULL, '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'SSE', 'Black Smith Shop', 'blacksmith'),
  ('SSE-TC-001', 'SSE Tin & Copper Smith Shop', 'sse-tc-001@heritagex.rail', NULL, '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'SSE', 'Tin & Copper Smith Shop', 'tin-copper'),
  ('SSE-WLD-001', 'SSE Welding Shop', 'sse-wld-001@heritagex.rail', NULL, '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'SSE', 'Welding Shop', 'welding'),
  ('SSE-BW-001', 'SSE Boiler & Welding', 'sse-bw-001@heritagex.rail', NULL, '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'SSE', 'Boiler & Welding', 'boiler-welding'),
  ('SSE-PNT-001', 'SSE Painting Shop', 'sse-pnt-001@heritagex.rail', NULL, '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'SSE', 'Painting Shop', 'painting'),
  ('SSE-TRM-001', 'SSE Trimming & Upholstering', 'sse-trm-001@heritagex.rail', NULL, '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'SSE', 'Trimming & Upholstering', 'trimming'),
  ('SSE-MTR-001', 'SSE Motor Shop', 'sse-mtr-001@heritagex.rail', NULL, '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'SSE', 'Motor Shop', 'motor'),
  ('SSE-ELC-001', 'SSE Electrical Shop', 'sse-elc-001@heritagex.rail', NULL, '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'SSE', 'Electrical', 'electrical'),
  ('SSE-WHL-001', 'SSE Wheel & Bogie Shop', 'sse-whl-001@heritagex.rail', NULL, '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'SSE', 'Wheel & Bogie Shop', 'wheel-shop'),
  ('SSE-CRP-001', 'SSE Carpenter Shop', 'sse-crp-001@heritagex.rail', NULL, '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'SSE', 'Carpenter Shop', 'carpenter'),
  ('SSE-ERC-001', 'SSE Erecting', 'sse-erc-001@heritagex.rail', NULL, '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S', 'SSE', 'Erecting', 'erecting')
ON DUPLICATE KEY UPDATE name = VALUES(name), role = VALUES(role), section = VALUES(section), shop_slug = VALUES(shop_slug);

UPDATE employees SET shop_slug = 'carriage-wagon' WHERE employee_id IN ('SSE-CW-101', 'SSE-CW-TEST') AND shop_slug IS NULL;
UPDATE employees SET shop_slug = 'administration' WHERE employee_id = 'ADMIN-001' AND shop_slug IS NULL;

-- Historical examination records so every coach passport opens with data (dates relative to 28 Oct 2026)
INSERT INTO coach_examinations (sheet_no, coach_id, schedule, examined_on, shop_slug, shop_name, examiner_name, examiner_role, fit, defects_count, remarks, sections)
VALUES
  ('CS-SEED-001', 1, 'daily', '2026-10-27', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-002', 1, 'A', '2026-10-20', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-003', 1, 'B', '2026-08-09', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-004', 1, 'C', '2026-06-15', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-005', 1, 'MOH', '2026-03-02', 'carriage-wagon', 'Carriage & Wagon Shop / TDH', 'SSE C&W/WS/TDH (Workshop)', 'SSE_CW_WS', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-006', 1, 'POH', '2025-05-16', 'carriage-wagon', 'Carriage & Wagon Shop / TDH', 'SSE C&W/WS/TDH (Workshop)', 'SSE_CW_WS', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-007', 2, 'daily', '2026-10-27', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-008', 2, 'A', '2026-10-03', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-009', 2, 'B', '2026-08-29', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-010', 2, 'C', '2026-07-20', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-011', 2, 'MOH', '2026-01-01', 'carriage-wagon', 'Carriage & Wagon Shop / TDH', 'SSE C&W/WS/TDH (Workshop)', 'SSE_CW_WS', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-012', 2, 'POH', '2025-09-23', 'carriage-wagon', 'Carriage & Wagon Shop / TDH', 'SSE C&W/WS/TDH (Workshop)', 'SSE_CW_WS', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-013', 3, 'daily', '2026-10-26', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-014', 3, 'A', '2026-10-18', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-015', 3, 'B', '2026-08-19', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-016', 3, 'C', '2026-04-11', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-017', 3, 'MOH', '2026-06-30', 'carriage-wagon', 'Carriage & Wagon Shop / TDH', 'SSE C&W/WS/TDH (Workshop)', 'SSE_CW_WS', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-018', 3, 'POH', '2026-04-11', 'carriage-wagon', 'Carriage & Wagon Shop / TDH', 'SSE C&W/WS/TDH (Workshop)', 'SSE_CW_WS', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-019', 4, 'daily', '2026-10-27', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-020', 4, 'A', '2026-10-25', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-021', 4, 'B', '2026-09-28', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-022', 4, 'C', '2026-07-30', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-023', 4, 'MOH', '2026-07-20', 'carriage-wagon', 'Carriage & Wagon Shop / TDH', 'SSE C&W/WS/TDH (Workshop)', 'SSE_CW_WS', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-024', 4, 'POH', '2025-01-06', 'carriage-wagon', 'Carriage & Wagon Shop / TDH', 'SSE C&W/WS/TDH (Workshop)', 'SSE_CW_WS', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-025', 5, 'daily', '2026-10-27', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-026', 5, 'A', '2026-10-22', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-027', 5, 'B', '2026-09-08', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-028', 5, 'C', '2026-09-08', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-029', 5, 'MOH', '2026-08-29', 'carriage-wagon', 'Carriage & Wagon Shop / TDH', 'SSE C&W/WS/TDH (Workshop)', 'SSE_CW_WS', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-030', 5, 'POH', '2026-07-30', 'carriage-wagon', 'Carriage & Wagon Shop / TDH', 'SSE C&W/WS/TDH (Workshop)', 'SSE_CW_WS', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-031', 6, 'daily', '2026-10-27', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-032', 6, 'A', '2026-10-16', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-033', 6, 'B', '2026-08-04', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-034', 6, 'C', '2026-05-11', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-035', 6, 'MOH', '2025-11-12', 'carriage-wagon', 'Carriage & Wagon Shop / TDH', 'SSE C&W/WS/TDH (Workshop)', 'SSE_CW_WS', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-036', 6, 'POH', '2025-03-07', 'carriage-wagon', 'Carriage & Wagon Shop / TDH', 'SSE C&W/WS/TDH (Workshop)', 'SSE_CW_WS', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-037', 7, 'daily', '2026-10-27', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-038', 7, 'A', '2026-10-24', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-039', 7, 'B', '2026-10-08', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-040', 7, 'C', '2026-10-08', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-041', 7, 'MOH', '2026-04-11', 'carriage-wagon', 'Carriage & Wagon Shop / TDH', 'SSE C&W/WS/TDH (Workshop)', 'SSE_CW_WS', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-042', 7, 'POH', '2026-01-01', 'carriage-wagon', 'Carriage & Wagon Shop / TDH', 'SSE C&W/WS/TDH (Workshop)', 'SSE_CW_WS', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-043', 8, 'daily', '2026-10-25', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-044', 8, 'A', '2026-10-19', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-045', 8, 'B', '2026-09-03', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-046', 8, 'C', '2026-06-30', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-047', 8, 'MOH', '2025-10-23', 'carriage-wagon', 'Carriage & Wagon Shop / TDH', 'SSE C&W/WS/TDH (Workshop)', 'SSE_CW_WS', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-048', 8, 'POH', '2025-06-15', 'carriage-wagon', 'Carriage & Wagon Shop / TDH', 'SSE C&W/WS/TDH (Workshop)', 'SSE_CW_WS', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-049', 9, 'daily', '2026-10-27', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-050', 9, 'A', '2026-10-26', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-051', 9, 'B', '2026-10-18', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-052', 9, 'C', '2026-10-18', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-053', 9, 'MOH', '2026-10-18', 'carriage-wagon', 'Carriage & Wagon Shop / TDH', 'SSE C&W/WS/TDH (Workshop)', 'SSE_CW_WS', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-054', 9, 'POH', '2026-10-18', 'carriage-wagon', 'Carriage & Wagon Shop / TDH', 'SSE C&W/WS/TDH (Workshop)', 'SSE_CW_WS', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-055', 10, 'daily', '2026-10-27', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-056', 10, 'A', '2026-10-21', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-057', 10, 'B', '2026-09-18', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-058', 10, 'C', '2026-06-10', 'cw-tdh-shed', 'C&W / TDH (Running Shed)', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-059', 10, 'MOH', '2026-03-22', 'carriage-wagon', 'Carriage & Wagon Shop / TDH', 'SSE C&W/WS/TDH (Workshop)', 'SSE_CW_WS', 1, 0, 'Historical record (seed)', '[]'),
  ('CS-SEED-060', 10, 'POH', '2025-09-03', 'carriage-wagon', 'Carriage & Wagon Shop / TDH', 'SSE C&W/WS/TDH (Workshop)', 'SSE_CW_WS', 1, 0, 'Historical record (seed)', '[]');

-- ===== 003 backend modules =====
DROP TABLE IF EXISTS annexure3_records;
DROP TABLE IF EXISTS coach_extensions;
DROP TABLE IF EXISTS shop_materials;
DROP TABLE IF EXISTS office_memo_recipients;
DROP TABLE IF EXISTS office_memos;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS calendar_files;
CREATE TABLE IF NOT EXISTS calendar_files (
  id INT AUTO_INCREMENT PRIMARY KEY,
  month_key VARCHAR(7) NULL,
  original_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL DEFAULT 'application/pdf',
  size_bytes INT NOT NULL,
  stored_name VARCHAR(120) NOT NULL UNIQUE,
  uploaded_by_id INT NULL,
  uploaded_by_name VARCHAR(120) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  recipient_shop_slug VARCHAR(60) NOT NULL,
  type VARCHAR(40) NOT NULL,
  title VARCHAR(255) NOT NULL,
  body TEXT NULL,
  metadata TEXT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_by_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notif_shop (recipient_shop_slug, is_read, id)
);
CREATE TABLE IF NOT EXISTS office_memos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ref_no VARCHAR(80) NOT NULL UNIQUE,
  from_shop_slug VARCHAR(60) NOT NULL,
  from_name VARCHAR(120) NULL,
  from_designation VARCHAR(120) NULL,
  subject VARCHAR(255) NOT NULL,
  body TEXT NOT NULL,
  priority VARCHAR(20) NOT NULL DEFAULT 'Normal',
  attachments TEXT NULL,
  conversation_id VARCHAR(60) NULL,
  created_by_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS office_memo_recipients (
  id INT AUTO_INCREMENT PRIMARY KEY,
  memo_id INT NOT NULL,
  shop_slug VARCHAR(60) NOT NULL,
  role VARCHAR(4) NOT NULL DEFAULT 'to',
  status VARCHAR(20) NOT NULL DEFAULT 'Pending',
  received_at TIMESTAMP NULL,
  received_by VARCHAR(120) NULL,
  completed_at TIMESTAMP NULL,
  remark TEXT NULL,
  UNIQUE KEY uq_memo_shop (memo_id, shop_slug)
);
CREATE TABLE IF NOT EXISTS shop_materials (
  id INT AUTO_INCREMENT PRIMARY KEY,
  shop_slug VARCHAR(60) NOT NULL,
  item VARCHAR(255) NOT NULL,
  qty INT NOT NULL DEFAULT 1,
  unit VARCHAR(20) NOT NULL DEFAULT 'pcs',
  coach VARCHAR(40) NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'Requested',
  requested_by VARCHAR(120) NULL,
  requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_mat_shop (shop_slug)
);
CREATE TABLE IF NOT EXISTS coach_extensions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  coach_id INT NOT NULL,
  schedule VARCHAR(5) NOT NULL,
  ext_no INT NOT NULL,
  months INT NOT NULL DEFAULT 3,
  cycle_last_on DATE NOT NULL,
  previous_due DATE NOT NULL,
  new_due DATE NOT NULL,
  adme_name VARCHAR(120) NOT NULL,
  adme_letter_no VARCHAR(80) NOT NULL,
  adme_letter_date DATE NOT NULL,
  adme_letter_file TEXT NULL,
  reason TEXT NULL,
  schedule_c_exam_id INT NOT NULL UNIQUE,
  granted_by_id INT NULL,
  granted_by_name VARCHAR(120) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_ext_coach (coach_id, schedule)
);
CREATE TABLE IF NOT EXISTS annexure3_records (
  id INT AUTO_INCREMENT PRIMARY KEY,
  form_type VARCHAR(20) NOT NULL,
  coach_id INT NULL,
  record_date DATE NOT NULL,
  data TEXT NOT NULL,
  created_by_id INT NULL,
  created_by_name VARCHAR(120) NULL,
  created_by_role VARCHAR(30) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_a3_coach (form_type, coach_id)
);

DROP TABLE IF EXISTS password_history;
DROP TABLE IF EXISTS account_otps;
CREATE TABLE IF NOT EXISTS account_otps (
  id INT AUTO_INCREMENT PRIMARY KEY,
  employee_id INT NOT NULL,
  purpose VARCHAR(20) NOT NULL DEFAULT 'password',
  otp_hash VARCHAR(64) NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  used TINYINT(1) NOT NULL DEFAULT 0,
  locked_until BIGINT NULL,
  expires_at BIGINT NOT NULL,
  created_at BIGINT NOT NULL,
  INDEX idx_acc_otp (employee_id, used, id)
);
CREATE TABLE IF NOT EXISTS password_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  employee_id INT NOT NULL,
  hash VARCHAR(100) NOT NULL,
  created_at BIGINT NOT NULL,
  INDEX idx_pwh (employee_id, id)
);

DROP TABLE IF EXISTS dpr_lines;
DROP TABLE IF EXISTS dpr_days;
DROP TABLE IF EXISTS sub_work_catalog;
DROP TABLE IF EXISTS technician_attendance;
DROP TABLE IF EXISTS technician_loans;
DROP TABLE IF EXISTS technicians;
CREATE TABLE IF NOT EXISTS technicians (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tech_code VARCHAR(30) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  relation_name VARCHAR(100) NULL,
  dob DATE NULL,
  joined_on DATE NULL,
  trade VARCHAR(40) NOT NULL,
  skill_level VARCHAR(30) NULL,
  phone VARCHAR(20) NULL,
  address VARCHAR(255) NULL,
  id_proof VARCHAR(60) NULL,
  home_shop_slug VARCHAR(60) NOT NULL,
  status VARCHAR(12) NOT NULL DEFAULT 'Active',
  created_by_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_tech_home (home_shop_slug, status)
);
CREATE TABLE IF NOT EXISTS technician_loans (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tech_id INT NOT NULL,
  from_shop VARCHAR(60) NOT NULL,
  to_shop VARCHAR(60) NOT NULL,
  from_date DATE NOT NULL,
  to_date DATE NULL,
  status VARCHAR(12) NOT NULL DEFAULT 'Pending',
  reason VARCHAR(255) NULL,
  requested_by VARCHAR(100) NULL,
  decided_by VARCHAR(100) NULL,
  decision_note VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_loan_to (to_shop, status),
  INDEX idx_loan_tech (tech_id, status)
);
CREATE TABLE IF NOT EXISTS technician_attendance (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tech_id INT NOT NULL,
  shop_slug VARCHAR(60) NOT NULL,
  work_date DATE NOT NULL,
  status VARCHAR(10) NOT NULL,
  UNIQUE KEY uq_att (tech_id, work_date)
);
CREATE TABLE IF NOT EXISTS sub_work_catalog (
  id INT AUTO_INCREMENT PRIMARY KEY,
  shop_slug VARCHAR(60) NOT NULL,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(255) NOT NULL,
  manual_ref VARCHAR(60) NULL,
  applies_to VARCHAR(5) NOT NULL DEFAULT 'BOTH',
  is_default TINYINT(1) NOT NULL DEFAULT 1,
  inferred TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  UNIQUE KEY uq_catalog (shop_slug, code)
);
CREATE TABLE IF NOT EXISTS dpr_days (
  id INT AUTO_INCREMENT PRIMARY KEY,
  shop_slug VARCHAR(60) NOT NULL,
  work_date DATE NOT NULL,
  status VARCHAR(10) NOT NULL DEFAULT 'Draft',
  workforce_present INT NOT NULL DEFAULT 0,
  submitted_by_id INT NULL,
  submitted_by_name VARCHAR(100) NULL,
  submitted_by_emp VARCHAR(50) NULL,
  submitted_at TIMESTAMP NULL,
  reopen_note VARCHAR(255) NULL,
  UNIQUE KEY uq_dpr_day (shop_slug, work_date)
);
CREATE TABLE IF NOT EXISTS dpr_lines (
  id INT AUTO_INCREMENT PRIMARY KEY,
  day_id INT NOT NULL,
  shop_slug VARCHAR(60) NOT NULL,
  work_date DATE NOT NULL,
  visit_id INT NOT NULL,
  coach_id INT NOT NULL,
  visit_type VARCHAR(3) NOT NULL,
  catalog_id INT NOT NULL,
  work_name VARCHAR(255) NOT NULL,
  manual_ref VARCHAR(60) NULL,
  tech_id INT NOT NULL,
  hours DECIMAL(4,1) NOT NULL,
  status VARCHAR(12) NOT NULL,
  hold_reason VARCHAR(60) NULL,
  remark VARCHAR(255) NULL,
  entered_by_id INT NULL,
  entered_by_name VARCHAR(100) NULL,
  entered_by_emp VARCHAR(50) NULL,
  withdrawn TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_dpr_visit (visit_id),
  INDEX idx_dpr_tech (tech_id, work_date),
  INDEX idx_dpr_day (day_id)
);

-- Signatures table
CREATE TABLE IF NOT EXISTS user_signatures (
  id INT AUTO_INCREMENT PRIMARY KEY,
  employee_id VARCHAR(50) NOT NULL,
  version INT NOT NULL DEFAULT 1,
  processed_file VARCHAR(255) NOT NULL,
  original_file VARCHAR(255) NOT NULL,
  sha256 VARCHAR(64) NOT NULL,
  width INT NOT NULL,
  height INT NOT NULL,
  ink_color VARCHAR(20) NOT NULL DEFAULT '#1b2a4a',
  status VARCHAR(20) NOT NULL DEFAULT 'Active',
  revoked_reason TEXT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sig_emp (employee_id, status)
);

-- Memo electronic signatures table
CREATE TABLE IF NOT EXISTS memo_signatures (
  id INT AUTO_INCREMENT PRIMARY KEY,
  memo_id INT NOT NULL,
  employee_id VARCHAR(50) NOT NULL,
  signer_name VARCHAR(100) NOT NULL,
  role VARCHAR(50) NOT NULL,
  designation VARCHAR(100) NULL,
  signature_id INT NOT NULL,
  memo_hash VARCHAR(64) NOT NULL,
  signed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_memo_sig (memo_id)
);

