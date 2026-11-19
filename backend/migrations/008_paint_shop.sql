-- Migration 008: Paint Shop Master & Compliance with Atkins Manual Chapter 11
-- Safe to re-run (CREATE TABLE IF NOT EXISTS, ALTER TABLE ADD COLUMN)

CREATE TABLE IF NOT EXISTS paint_procedures (
  id VARCHAR(20) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  manual_ref VARCHAR(50) NOT NULL,
  description TEXT,
  total_stages INT NOT NULL DEFAULT 5,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS paint_procedure_stages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  procedure_id VARCHAR(20) NOT NULL,
  stage_no INT NOT NULL,
  day_label VARCHAR(50) NOT NULL,
  activity TEXT NOT NULL,
  products VARCHAR(255) NOT NULL,
  is_standard VARCHAR(100) NOT NULL,
  abrasive_grade VARCHAR(50) NULL,
  min_dft_um INT NOT NULL DEFAULT 0,
  min_cure_hours INT NOT NULL DEFAULT 0,
  sign_role VARCHAR(50) NOT NULL DEFAULT 'SSE_PAINT',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_proc_stage (procedure_id, stage_no)
);

CREATE TABLE IF NOT EXISTS paint_jobs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  coach_id INT NOT NULL,
  visit_id INT NULL,
  procedure_type VARCHAR(20) NOT NULL DEFAULT 'C', -- 'A', 'C', 'TOUCHUP', 'NONE'
  recommended_procedure VARCHAR(20) NOT NULL DEFAULT 'C',
  recommendation_reason TEXT NULL,
  decided_by VARCHAR(100) NULL,
  decision_reason TEXT NULL,
  exterior_scope VARCHAR(50) NOT NULL DEFAULT 'FULL', -- 'FULL', 'TOUCHUP', 'LETTERING_ONLY', 'NONE'
  interior_scope VARCHAR(50) NOT NULL DEFAULT 'CLEAN_ONLY', -- 'CLEAN_ONLY', 'REPAINT'
  corrosion_extensive TINYINT(1) NOT NULL DEFAULT 0,
  status VARCHAR(50) NOT NULL DEFAULT 'AWAITING_ENTRY', -- 'AWAITING_ENTRY', 'IN_PAINT_SHOP', 'CURING', 'QUALITY_CHECK', 'PAINTING_COMPLETE', 'HANDED_BACK'
  current_stage INT NOT NULL DEFAULT 0,
  stage_can_start_at TIMESTAMP NULL,
  started_at TIMESTAMP NULL,
  completed_at TIMESTAMP NULL,
  handed_back_at TIMESTAMP NULL,
  return_date_marking VARCHAR(20) NULL, -- 'MM/YYYY'
  pnt_entry_sheet TEXT NULL, -- JSON of PNT-ENTRY checklist
  pnt_out_sheet TEXT NULL, -- JSON of PNT-OUT checklist
  water_tightness_test_result VARCHAR(50) NULL, -- 'PASSED', 'FAILED', 'NOT_TESTED'
  water_test_tester VARCHAR(100) NULL,
  water_test_time TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_coach (coach_id),
  INDEX idx_visit (visit_id)
);

CREATE TABLE IF NOT EXISTS paint_stage_records (
  id INT AUTO_INCREMENT PRIMARY KEY,
  job_id INT NOT NULL,
  procedure_id VARCHAR(20) NOT NULL,
  stage_no INT NOT NULL,
  stage_name VARCHAR(255) NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'PENDING', -- 'PENDING', 'IN_PROGRESS', 'CURING', 'COMPLETED'
  started_at TIMESTAMP NULL,
  ended_at TIMESTAMP NULL,
  cured_until TIMESTAMP NULL,
  abrasive_grade_used VARCHAR(50) NULL,
  petroleum_solvent_swab TINYINT(1) NOT NULL DEFAULT 0,
  paint_remover_used VARCHAR(100) NULL,
  weather_temp_c VARCHAR(20) NULL,
  humidity_pct VARCHAR(20) NULL,
  coats_applied INT NOT NULL DEFAULT 1,
  pale_colour_warning TINYINT(1) NOT NULL DEFAULT 0,
  signed_by_name VARCHAR(100) NULL,
  signed_by_emp VARCHAR(50) NULL,
  signed_at TIMESTAMP NULL,
  signature_hash VARCHAR(128) NULL,
  remarks TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_job_stage (job_id, stage_no)
);

CREATE TABLE IF NOT EXISTS paint_stage_dft_readings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  stage_record_id INT NOT NULL,
  reading_no INT NOT NULL,
  location_name VARCHAR(100) NOT NULL,
  dft_um REAL NOT NULL,
  min_dft_um REAL NOT NULL,
  is_pass TINYINT(1) NOT NULL DEFAULT 1,
  measured_by VARCHAR(100) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_stage_reading (stage_record_id)
);

CREATE TABLE IF NOT EXISTS paint_colours (
  id INT AUTO_INCREMENT PRIMARY KEY,
  area VARCHAR(100) NOT NULL, -- 'Exterior Body', 'Roof', 'Underframe & Bogies', 'Lining & Lettering', etc.
  colour_name VARCHAR(100) NOT NULL,
  pl_number VARCHAR(50) NOT NULL,
  finish VARCHAR(50) NOT NULL DEFAULT 'Gloss', -- 'Gloss', 'Semi-Gloss', 'Matt'
  is_standard VARCHAR(100) NOT NULL,
  hex_color VARCHAR(20) NOT NULL DEFAULT '#1e3a8a',
  coach_class VARCHAR(50) NOT NULL DEFAULT 'ALL', -- 'ALL', 'FIRST', 'SECOND', 'GUARD'
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS paint_scheme_rules (
  id INT AUTO_INCREMENT PRIMARY KEY,
  coach_type VARCHAR(50) NOT NULL DEFAULT 'ALL',
  coach_class VARCHAR(50) NOT NULL DEFAULT 'ALL',
  component_area VARCHAR(100) NOT NULL,
  colour_id INT NOT NULL,
  recommended_coats INT NOT NULL DEFAULT 2,
  min_dft_total_um INT NOT NULL DEFAULT 80,
  mandatory_do_not_paint TINYINT(1) NOT NULL DEFAULT 0,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS coach_markings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  coach_id INT NOT NULL,
  job_id INT NULL,
  coach_number VARCHAR(50) NOT NULL,
  owning_railway VARCHAR(50) NOT NULL DEFAULT 'NFR / DHR',
  class_code VARCHAR(20) NOT NULL DEFAULT 'I', -- 'I', 'II'
  compartment_words VARCHAR(100) NULL, -- 'Guard', 'Luggage', 'Postal', etc.
  mechanical_code VARCHAR(50) NOT NULL DEFAULT 'FCZ',
  seating_capacity INT NOT NULL DEFAULT 18,
  tare_weight_t REAL NOT NULL DEFAULT 7.5,
  carrying_capacity_t REAL NOT NULL DEFAULT 1.5,
  return_date VARCHAR(20) NOT NULL, -- 'MM/YYYY'
  drawing_ref VARCHAR(100) NOT NULL DEFAULT 'CSC-970',
  confirmed_by_sse VARCHAR(100) NULL,
  confirmed_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_coach_mark (coach_id)
);

CREATE TABLE IF NOT EXISTS paint_materials (
  id INT AUTO_INCREMENT PRIMARY KEY,
  pl_number VARCHAR(50) NOT NULL UNIQUE,
  material_name VARCHAR(150) NOT NULL,
  category VARCHAR(50) NOT NULL, -- 'Primer', 'Filler/Stopper', 'Undercoat', 'Finishing Paint', 'Abrasive', 'Brush', 'Chemical'
  unit VARCHAR(20) NOT NULL DEFAULT 'litres', -- 'litres', 'kg', 'sheets', 'nos'
  is_standard VARCHAR(100) NOT NULL,
  current_stock REAL NOT NULL DEFAULT 0,
  reorder_level REAL NOT NULL DEFAULT 10,
  specification_notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS paint_material_transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  material_id INT NOT NULL,
  job_id INT NULL,
  stage_record_id INT NULL,
  tx_type VARCHAR(20) NOT NULL, -- 'INDENT', 'RECEIPT', 'CONSUMPTION', 'RETURN'
  qty REAL NOT NULL,
  batch_no VARCHAR(100) NULL,
  issued_to_tech VARCHAR(100) NULL,
  remarks TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Seed Initial Procedures
INSERT IGNORE INTO paint_procedures (id, name, manual_ref, description, total_stages) VALUES
('A', 'Procedure A (Heavy POH / Bare Metal)', '§1108', 'Intensive 9-stage procedure for coaches with extensive corrosion, wooden-bodied stock, or 48-54 month heavy POH cycle.', 9),
('C', 'Procedure C (Standard MOH / Light POH)', '§1109', '5-stage maintenance painting for MOH and intermediate POH overhauls with sound base paint.', 5),
('TOUCHUP', 'Touch-up & Lettering Only', '§1101', 'Minor spot paint repair, defect touch-ups, and lettering refresh.', 2);

-- Seed Procedure A Stages (§1108)
INSERT IGNORE INTO paint_procedure_stages (procedure_id, stage_no, day_label, activity, products, is_standard, abrasive_grade, min_dft_um, min_cure_hours, sign_role) VALUES
('A', 1, 'Stage 1 (Strip & Clean)', 'Strip old paint to bare metal using paint remover. Swab thoroughly with petroleum-hydrocarbon solvent to remove wax and grease.', 'Paint Remover + Petroleum Hydrocarbon Solvent', 'IS:1745', 'None', 0, 4, 'SSE_PAINT'),
('A', 2, 'Stage 2 (Primer Coat)', 'Apply one coat of red-oxide zinc-chromate primer by brush. Ensure continuous wet film on all exposed metal.', 'Red-oxide zinc-chromate primer (PL 7707-0409)', 'IS:8662 / IS:2074', 'None', 30, 16, 'SSE_PAINT'),
('A', 3, 'Stage 3 (Putty & Filler)', 'Apply synthetic knifing stopper/filler over entire surface or spot depressions to achieve a smooth, level base.', 'Synthetic knifing stopper (PL 7790-0157) & filler', 'IS:5083 / IS:110-83', 'None', 50, 12, 'SSE_PAINT'),
('A', 4, 'Stage 4 (Wet Flattening 1)', 'Wet rub-down filler and putty until flat and uniform. Flush with clean water and dry thoroughly.', 'Waterproof silicon-carbide abrasive paper', 'IS:2824', '120 / 220', 0, 4, 'SSE_PAINT'),
('A', 5, 'Stage 5 (Undercoat)', 'Apply one full coat of synthetic enamel undercoat by brush or spray.', 'Synthetic enamel undercoat (PL 7703-series)', 'IS:8662-93', 'None', 25, 12, 'SSE_PAINT'),
('A', 6, 'Stage 6 (Wet Flattening 2)', 'Fine wet rub-down of undercoat surface. Ensure surface is free of brush marks and nibs.', 'Waterproof silicon-carbide abrasive paper', 'IS:2824', '320', 0, 4, 'SSE_PAINT'),
('A', 7, 'Stage 7 (First Finish Coat)', 'Apply first coat of synthetic enamel finishing paint in specified DHR livery colours.', 'Synthetic enamel finishing paint', 'IS:8662-93 / IS:133-93', 'None', 25, 16, 'SSE_PAINT'),
('A', 8, 'Stage 8 (Fine Flattening)', 'De-nib and flatten surface with ultra-fine abrasive paper to prepare for mirror gloss finish coat.', 'Waterproof silicon-carbide abrasive paper', 'IS:2824', '400', 0, 4, 'SSE_PAINT'),
('A', 9, 'Stage 9 (Final Finish & Marking)', 'Apply second finish coat to gloss mirror finish. Execute lettering, lining, class markings, tare weight and return date TDH Workshop.', 'Synthetic enamel finishing + Lettering enamel', 'IS:8662-93 / CSC-970', 'None', 25, 24, 'SSE_PAINT');

-- Seed Procedure C Stages (§1109)
INSERT IGNORE INTO paint_procedure_stages (procedure_id, stage_no, day_label, activity, products, is_standard, abrasive_grade, min_dft_um, min_cure_hours, sign_role) VALUES
('C', 1, 'Stage 1 (Clean & Spot Prime)', 'Wash and rub down bad spots and rust. Spot prime bare patches with red-oxide zinc-chromate primer.', 'Red-oxide zinc-chromate primer (PL 7707-0409)', 'IS:8662', '120', 0, 8, 'SSE_PAINT'),
('C', 2, 'Stage 2 (Spot Putty)', 'Apply knifing stopper/putty to depressions, dents, and surface irregularities. Allow to cure dry.', 'Synthetic knifing stopper (PL 7790-0157)', 'IS:5083', 'None', 0, 8, 'SSE_PAINT'),
('C', 3, 'Stage 3 (Rub & Undercoat)', 'Rub down putty with abrasive paper, clean, dry, and apply one full coat of synthetic enamel undercoat.', 'Synthetic enamel undercoat', 'IS:8662-93', '120 / 220', 25, 12, 'SSE_PAINT'),
('C', 4, 'Stage 4 (Flatten & 1st Finish)', 'Flatten undercoat with fine abrasive paper. Apply first finishing coat of synthetic enamel.', 'Synthetic enamel finishing paint', 'IS:8662-93 / IS:133-93', '320', 25, 12, 'SSE_PAINT'),
('C', 5, 'Stage 5 (Final Finish & Markings)', 'Flatten with 400 paper. Apply second finishing coat, lining, lettering, tare weight and next TDH return date.', 'Synthetic enamel finishing + Lettering enamel', 'IS:8662-93 / CSC-970', '400', 25, 24, 'SSE_PAINT');

-- Seed Colours Master (§1105)
INSERT IGNORE INTO paint_colours (area, colour_name, pl_number, finish, is_standard, hex_color, coach_class, notes) VALUES
('Exterior Body', 'Royal Blue', '7703-0210', 'Gloss', 'IS:5-1978 No. 216', '#1b3b6f', 'ALL', 'Standard exterior body livery for DHR passenger coaches'),
('Lining & Lettering', 'White / Pale Cream', '7703-0258', 'Gloss', 'IS:127-1950', '#f8fafc', 'ALL', 'Exterior lining, DHR/NFR insignia, and coach numbering'),
('Underframe & Bogies', 'Black Japan Type B', '7703-0105', 'Gloss', 'IS:341-1973', '#111827', 'ALL', 'Sole bars, bogies, truss rods, steps, brake levers. Do NOT apply to bearing surfaces!'),
('Roof', 'Silver Grey / Aluminium', '7703-0300', 'Semi-Gloss', 'IS:2339-1963', '#94a3b8', 'ALL', 'Exterior roof sheets (unless canvas/felt covered)'),
('Door Handles & Levers', 'Golden Yellow', '7703-0180', 'Gloss', 'IS:5-1978 No. 356', '#eab308', 'ALL', 'External grab handles (unless polished brass/chrome)'),
('Interior Walls (2nd Class)', 'Pale Cream / Light Biscuit', '7703-0412', 'Semi-Gloss', 'IS:133-1993', '#fef3c7', 'SECOND', 'Interior wall and partition panels'),
('Interior Ceiling', 'White Enamel', '7703-0401', 'Semi-Gloss', 'IS:133-1993', '#ffffff', 'ALL', 'Ceilings and luggage rack soffits'),
('Interior Mouldings', 'Dark Brown / Teak', '7703-0450', 'Gloss', 'IS:133-1993', '#451a03', 'SECOND', 'Steel and wooden trim mouldings'),
('Luggage & Guard Comp', 'Battleship Grey', '7703-0480', 'Semi-Gloss', 'IS:133-1993', '#475569', 'GUARD', 'Van and luggage compartment interiors');

-- Seed Standard Paint Materials Master (§1102)
INSERT IGNORE INTO paint_materials (pl_number, material_name, category, unit, is_standard, current_stock, reorder_level, specification_notes) VALUES
('7707-0409', 'Red-Oxide Zinc-Chromate Primer', 'Primer', 'litres', 'IS:8662-2004', 120.0, 30.0, 'Anti-corrosive primer for steel and bare metal'),
('7790-0157', 'Synthetic Knifing Stopper', 'Filler/Stopper', 'kg', 'IS:5083-1988', 85.0, 20.0, 'Putty for surface leveling and dent filling'),
('7719-0300', 'Oil of Turpentine', 'Chemical', 'litres', 'IS:533-1973', 95.0, 25.0, 'Thinner and cleaning solvent'),
('7703-0210', 'Synthetic Enamel Royal Blue', 'Finishing Paint', 'litres', 'IS:8662-1993', 150.0, 40.0, 'DHR coach body exterior finishing colour'),
('7703-0105', 'Black Japan Type B', 'Finishing Paint', 'litres', 'IS:341-1973', 180.0, 40.0, 'Underframe, bogie and chassis protective coating'),
('7703-0258', 'Synthetic Enamel White', 'Finishing Paint', 'litres', 'IS:8662-1993', 60.0, 15.0, 'Lettering, lining and markings'),
('7703-0180', 'Synthetic Enamel Golden Yellow', 'Finishing Paint', 'litres', 'IS:8662-1993', 35.0, 10.0, 'Door handles and grab irons'),
('7703-0300', 'Aluminium Paint / Silver Grey', 'Finishing Paint', 'litres', 'IS:2339-1963', 80.0, 20.0, 'Roof protection'),
('7101-0336', 'Flat Paint Brush 50 mm', 'Brush', 'nos', 'IS:384-2002', 24.0, 10.0, 'Bristle flat brush for panels and priming'),
('7101-0350', 'Flat Paint Brush 75 mm', 'Brush', 'nos', 'IS:384-2002', 20.0, 8.0, 'Broad flat brush for undercoats and roofs'),
('7101-0373', 'Round Brush No. 4/0', 'Brush', 'nos', 'IS:384-2002', 15.0, 5.0, 'Detail brush for mouldings and rivets'),
('7101-0390', 'Lettering Brush Set (1-12)', 'Brush', 'nos', 'Railway Spec', 12.0, 4.0, 'Fine lining and signwriting brushes'),
('7205-0120', 'Waterproof Abrasive Paper 120 Grit', 'Abrasive', 'sheets', 'IS:2824', 250.0, 50.0, 'Coarse wet flattening of filler'),
('7205-0220', 'Waterproof Abrasive Paper 220 Grit', 'Abrasive', 'sheets', 'IS:2824', 300.0, 60.0, 'Medium wet flattening'),
('7205-0320', 'Waterproof Abrasive Paper 320 Grit', 'Abrasive', 'sheets', 'IS:2824', 280.0, 50.0, 'Fine smoothing of undercoat'),
('7205-0400', 'Waterproof Abrasive Paper 400 Grit', 'Abrasive', 'sheets', 'IS:2824', 250.0, 50.0, 'Ultra-fine de-nibbing before final gloss coat');

