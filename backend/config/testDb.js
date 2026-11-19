const { DatabaseSync } = require('node:sqlite');

const database = new DatabaseSync(':memory:');
const PASSWORD_HASH = '$2b$10$RdGMB4daRC5izR2G6jtpA.wJwA2LB67dGgTXsesZBLOGJJYliTD9S';

database.exec(`
  CREATE TABLE employees (id INTEGER PRIMARY KEY AUTOINCREMENT, employee_id TEXT UNIQUE NOT NULL, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, phone TEXT, password TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'SSE', section TEXT NOT NULL, shop_slug TEXT, designation TEXT, is_active INTEGER NOT NULL DEFAULT 1, created_by_id INTEGER, must_change_password INTEGER NOT NULL DEFAULT 0, pwd_changed_at INTEGER, active_section TEXT NOT NULL DEFAULT 'workshop', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE user_signatures (id INTEGER PRIMARY KEY AUTOINCREMENT, employee_id TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, processed_file TEXT NOT NULL, original_file TEXT NOT NULL, sha256 TEXT NOT NULL, width INTEGER NOT NULL, height INTEGER NOT NULL, ink_color TEXT NOT NULL DEFAULT '#1b2a4a', status TEXT NOT NULL DEFAULT 'Active', revoked_reason TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE memo_signatures (id INTEGER PRIMARY KEY AUTOINCREMENT, memo_id INTEGER NOT NULL, employee_id TEXT NOT NULL, signer_name TEXT NOT NULL, role TEXT NOT NULL, designation TEXT, signature_id INTEGER NOT NULL, memo_hash TEXT NOT NULL, signed_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE user_otps (id INTEGER PRIMARY KEY AUTOINCREMENT, identifier TEXT NOT NULL, otp TEXT NOT NULL, expires_at TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE coaches (id INTEGER PRIMARY KEY AUTOINCREMENT, coach_number TEXT UNIQUE NOT NULL, coach_type TEXT NOT NULL, built_year INTEGER NOT NULL, built_at TEXT, brake_type TEXT, bearing_type TEXT, seating_capacity INTEGER, is_heritage INTEGER NOT NULL DEFAULT 1, heritage_listed INTEGER NOT NULL DEFAULT 1, unesco_permission_ref TEXT, unesco_permission_file TEXT, interior_scheme_notes TEXT, status TEXT NOT NULL DEFAULT 'ACTIVE', notes TEXT, current_section TEXT DEFAULT 'Carriage & Wagon', created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE maintenance_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, coach_id INTEGER NOT NULL, section TEXT DEFAULT 'Carriage & Wagon', description TEXT NOT NULL, status TEXT DEFAULT 'Pending', priority TEXT DEFAULT 'Medium', cost REAL DEFAULT 0, remarks TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE coach_shop_workers (id INTEGER PRIMARY KEY AUTOINCREMENT, employee_id TEXT UNIQUE NOT NULL, ticket_no TEXT, name TEXT NOT NULL, designation TEXT NOT NULL, shop_code TEXT NOT NULL, shop_name TEXT NOT NULL, sub_section TEXT, section TEXT NOT NULL, sse_id INTEGER, status TEXT DEFAULT 'Active', assigned_task TEXT, assigned_coach_id INTEGER, assigned_work_order_id INTEGER, created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE poh_checklist_templates (id INTEGER PRIMARY KEY AUTOINCREMENT, category TEXT NOT NULL, component TEXT NOT NULL, check_point TEXT NOT NULL, standard_criteria TEXT NOT NULL, display_order INTEGER DEFAULT 0);
  CREATE TABLE poh_inspections (id INTEGER PRIMARY KEY AUTOINCREMENT, coach_id INTEGER NOT NULL, inspector_id INTEGER NOT NULL, inspection_type TEXT DEFAULT 'POH', workshop_bay TEXT NOT NULL, status TEXT DEFAULT 'Draft', overall_verdict TEXT DEFAULT 'Under Inspection', inspection_date TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE poh_checklist_items (id INTEGER PRIMARY KEY AUTOINCREMENT, inspection_id INTEGER NOT NULL, template_id INTEGER, component TEXT NOT NULL, status TEXT NOT NULL, remarks TEXT);
  CREATE TABLE poh_defects (id INTEGER PRIMARY KEY AUTOINCREMENT, inspection_id INTEGER NOT NULL, component TEXT NOT NULL, defect_description TEXT NOT NULL, severity TEXT DEFAULT 'Major', photo_url TEXT, corrective_action TEXT, status TEXT DEFAULT 'Identified', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE inter_shop_memos (id INTEGER PRIMARY KEY AUTOINCREMENT, memo_number TEXT UNIQUE NOT NULL, parent_memo_id INTEGER, coach_id INTEGER NOT NULL, sender_shop_code TEXT NOT NULL, sender_shop_name TEXT NOT NULL, sender_sse_id INTEGER, receiver_shop_code TEXT NOT NULL, receiver_shop_name TEXT NOT NULL, component_name TEXT NOT NULL, quantity INTEGER NOT NULL DEFAULT 1, work_required TEXT NOT NULL, priority TEXT DEFAULT 'Medium', status TEXT DEFAULT 'Dispatched', assigned_worker_id INTEGER, forward_reason TEXT, remarks TEXT, defect_id INTEGER, received_at TEXT, completed_at TEXT, returned_at TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE inter_shop_memo_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, memo_id INTEGER NOT NULL, action TEXT NOT NULL, performed_by_id INTEGER, shop_code TEXT, shop_name TEXT, notes TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);

  CREATE TABLE work_calendars (id INTEGER PRIMARY KEY AUTOINCREMENT, month_key TEXT UNIQUE NOT NULL, year INTEGER NOT NULL, month INTEGER NOT NULL, weekly_off TEXT NOT NULL DEFAULT '[0]', holidays TEXT, file_json TEXT, published_by_id INTEGER, published_by_name TEXT, published_by_role TEXT, published_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE coach_shop_assignments (id INTEGER PRIMARY KEY AUTOINCREMENT, coach_id INTEGER NOT NULL, shop_slug TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'Repair', arrival_date TEXT NOT NULL, job TEXT, job_status TEXT NOT NULL DEFAULT 'Pending', remarks TEXT, steps TEXT, visit_id INTEGER, status TEXT NOT NULL DEFAULT 'Active', received_by TEXT, released_at TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE workshop_visits (id INTEGER PRIMARY KEY AUTOINCREMENT, visit_no TEXT UNIQUE NOT NULL, coach_id INTEGER NOT NULL, visit_type TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'AWAITING_GATE_IN', arrival_date TEXT NOT NULL, accepted_on TEXT, target_date TEXT, allowance_days INTEGER, completed_on TEXT, opened_by_id INTEGER, opened_by_name TEXT, remarks TEXT, incoming_sheet TEXT, outgoing_sheet TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE visit_signatures (id INTEGER PRIMARY KEY AUTOINCREMENT, visit_id INTEGER NOT NULL, step_key TEXT NOT NULL, role TEXT NOT NULL, signer_id INTEGER NOT NULL, signer_name TEXT NOT NULL, signer_employee_id TEXT NOT NULL, signed_at TEXT NOT NULL, remarks TEXT, payload_hash TEXT NOT NULL, prev_hash TEXT NOT NULL, signature_hash TEXT NOT NULL, UNIQUE (visit_id, step_key));
  CREATE TABLE coach_examinations (id INTEGER PRIMARY KEY AUTOINCREMENT, sheet_no TEXT UNIQUE NOT NULL, coach_id INTEGER NOT NULL, schedule TEXT NOT NULL, examined_on TEXT NOT NULL, shop_slug TEXT NOT NULL, shop_name TEXT NOT NULL, examiner_id INTEGER, examiner_name TEXT NOT NULL, examiner_role TEXT NOT NULL, fit INTEGER NOT NULL DEFAULT 1, defects_count INTEGER NOT NULL DEFAULT 0, remarks TEXT, sections TEXT, visit_id INTEGER, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE coach_defects (id INTEGER PRIMARY KEY AUTOINCREMENT, coach_id INTEGER NOT NULL, examination_id INTEGER, visit_id INTEGER, schedule TEXT, section_title TEXT, item_text TEXT, description TEXT NOT NULL, severity TEXT NOT NULL DEFAULT 'Major', raised_by_id INTEGER, raised_by_name TEXT, raised_shop_slug TEXT, assigned_shop_slug TEXT NOT NULL, assigned_shop_code TEXT NOT NULL, assigned_shop_name TEXT NOT NULL, memo_id INTEGER, memo_number TEXT, status TEXT NOT NULL DEFAULT 'Memo sent', rectified_at TEXT, rectified_by TEXT, rectification_remarks TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);

  CREATE TABLE calendar_files (id INTEGER PRIMARY KEY AUTOINCREMENT, month_key TEXT, original_name TEXT NOT NULL, mime_type TEXT NOT NULL DEFAULT 'application/pdf', size_bytes INTEGER NOT NULL, stored_name TEXT UNIQUE NOT NULL, uploaded_by_id INTEGER, uploaded_by_name TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE notifications (id INTEGER PRIMARY KEY AUTOINCREMENT, recipient_shop_slug TEXT NOT NULL, type TEXT NOT NULL, title TEXT NOT NULL, body TEXT, metadata TEXT, is_read INTEGER NOT NULL DEFAULT 0, created_by_id INTEGER, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE office_memos (id INTEGER PRIMARY KEY AUTOINCREMENT, ref_no TEXT UNIQUE NOT NULL, from_shop_slug TEXT NOT NULL, from_name TEXT, from_designation TEXT, subject TEXT NOT NULL, body TEXT NOT NULL, priority TEXT NOT NULL DEFAULT 'Normal', attachments TEXT, conversation_id TEXT, created_by_id INTEGER, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE office_memo_recipients (id INTEGER PRIMARY KEY AUTOINCREMENT, memo_id INTEGER NOT NULL, shop_slug TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'to', status TEXT NOT NULL DEFAULT 'Pending', received_at TEXT, received_by TEXT, completed_at TEXT, remark TEXT, UNIQUE (memo_id, shop_slug));
  CREATE TABLE shop_materials (id INTEGER PRIMARY KEY AUTOINCREMENT, shop_slug TEXT NOT NULL, item TEXT NOT NULL, qty INTEGER NOT NULL DEFAULT 1, unit TEXT NOT NULL DEFAULT 'pcs', coach TEXT, status TEXT NOT NULL DEFAULT 'Requested', requested_by TEXT, requested_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE coach_extensions (id INTEGER PRIMARY KEY AUTOINCREMENT, coach_id INTEGER NOT NULL, schedule TEXT NOT NULL, ext_no INTEGER NOT NULL, months INTEGER NOT NULL DEFAULT 3, cycle_last_on TEXT NOT NULL, previous_due TEXT NOT NULL, new_due TEXT NOT NULL, adme_name TEXT NOT NULL, adme_letter_no TEXT NOT NULL, adme_letter_date TEXT NOT NULL, adme_letter_file TEXT, reason TEXT, schedule_c_exam_id INTEGER UNIQUE NOT NULL, granted_by_id INTEGER, granted_by_name TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE annexure3_records (id INTEGER PRIMARY KEY AUTOINCREMENT, form_type TEXT NOT NULL, coach_id INTEGER, record_date TEXT NOT NULL, data TEXT NOT NULL, created_by_id INTEGER, created_by_name TEXT, created_by_role TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE account_otps (id INTEGER PRIMARY KEY AUTOINCREMENT, employee_id INTEGER NOT NULL, purpose TEXT NOT NULL DEFAULT 'password', otp_hash TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, used INTEGER NOT NULL DEFAULT 0, locked_until INTEGER, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL);
  CREATE TABLE password_history (id INTEGER PRIMARY KEY AUTOINCREMENT, employee_id INTEGER NOT NULL, hash TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE technicians (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tech_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  relation_name TEXT NULL,
  dob TEXT NULL,
  joined_on TEXT NULL,
  trade TEXT NOT NULL,
  skill_level TEXT NULL,
  phone TEXT NULL,
  address TEXT NULL,
  id_proof TEXT NULL,
  home_shop_slug TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Active',
  created_by_id INTEGER NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE technician_loans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tech_id INTEGER NOT NULL,
  from_shop TEXT NOT NULL,
  to_shop TEXT NOT NULL,
  from_date TEXT NOT NULL,
  to_date TEXT NULL,
  status TEXT NOT NULL DEFAULT 'Pending',
  reason TEXT NULL,
  requested_by TEXT NULL,
  decided_by TEXT NULL,
  decision_note TEXT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE technician_attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tech_id INTEGER NOT NULL,
  shop_slug TEXT NOT NULL,
  work_date TEXT NOT NULL,
  status TEXT NOT NULL,
  UNIQUE (tech_id, work_date)
);
CREATE TABLE sub_work_catalog (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_slug TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  manual_ref TEXT NULL,
  applies_to TEXT NOT NULL DEFAULT 'BOTH',
  is_default INTEGER NOT NULL DEFAULT 1,
  inferred INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE (shop_slug, code)
);
CREATE TABLE dpr_days (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_slug TEXT NOT NULL,
  work_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Draft',
  workforce_present INTEGER NOT NULL DEFAULT 0,
  submitted_by_id INTEGER NULL,
  submitted_by_name TEXT NULL,
  submitted_by_emp TEXT NULL,
  submitted_at TEXT,
  reopen_note TEXT NULL,
  UNIQUE (shop_slug, work_date)
);
CREATE TABLE dpr_lines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day_id INTEGER NOT NULL,
  shop_slug TEXT NOT NULL,
  work_date TEXT NOT NULL,
  visit_id INTEGER NOT NULL,
  coach_id INTEGER NOT NULL,
  visit_type TEXT NOT NULL,
  catalog_id INTEGER NOT NULL,
  work_name TEXT NOT NULL,
  manual_ref TEXT NULL,
  tech_id INTEGER NOT NULL,
  hours REAL NOT NULL,
  status TEXT NOT NULL,
  hold_reason TEXT NULL,
  remark TEXT NULL,
  entered_by_id INTEGER NULL,
  entered_by_name TEXT NULL,
  entered_by_emp TEXT NULL,
  withdrawn INTEGER NOT NULL DEFAULT 0,
  paint_stage_id INTEGER NULL,
  dft_um REAL NULL,
  coats INTEGER NULL,
  abrasive_grade TEXT NULL,
  area_m2 REAL NULL,
  measured_value REAL NULL,
  unit TEXT NULL,
  limit_status TEXT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE paint_procedures (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  manual_ref TEXT NOT NULL,
  description TEXT,
  total_stages INTEGER NOT NULL DEFAULT 5,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE paint_procedure_stages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  procedure_id TEXT NOT NULL,
  stage_no INTEGER NOT NULL,
  day_label TEXT NOT NULL,
  activity TEXT NOT NULL,
  products TEXT NOT NULL,
  is_standard TEXT NOT NULL,
  abrasive_grade TEXT NULL,
  min_dft_um INTEGER NOT NULL DEFAULT 0,
  min_cure_hours INTEGER NOT NULL DEFAULT 0,
  sign_role TEXT NOT NULL DEFAULT 'SSE_PAINT',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE paint_jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  coach_id INTEGER NOT NULL,
  visit_id INTEGER NULL,
  procedure_type TEXT NOT NULL DEFAULT 'C',
  recommended_procedure TEXT NOT NULL DEFAULT 'C',
  recommendation_reason TEXT NULL,
  decided_by TEXT NULL,
  decision_reason TEXT NULL,
  exterior_scope TEXT NOT NULL DEFAULT 'FULL',
  interior_scope TEXT NOT NULL DEFAULT 'CLEAN_ONLY',
  corrosion_extensive INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'AWAITING_ENTRY',
  current_stage INTEGER NOT NULL DEFAULT 0,
  stage_can_start_at TEXT NULL,
  started_at TEXT NULL,
  completed_at TEXT NULL,
  handed_back_at TEXT NULL,
  return_date_marking TEXT NULL,
  pnt_entry_sheet TEXT NULL,
  pnt_out_sheet TEXT NULL,
  water_tightness_test_result TEXT NULL,
  water_test_tester TEXT NULL,
  water_test_time TEXT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE paint_stage_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id INTEGER NOT NULL,
  procedure_id TEXT NOT NULL,
  stage_no INTEGER NOT NULL,
  stage_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  started_at TEXT NULL,
  ended_at TEXT NULL,
  cured_until TEXT NULL,
  abrasive_grade_used TEXT NULL,
  petroleum_solvent_swab INTEGER NOT NULL DEFAULT 0,
  paint_remover_used TEXT NULL,
  weather_temp_c TEXT NULL,
  humidity_pct TEXT NULL,
  coats_applied INTEGER NOT NULL DEFAULT 1,
  pale_colour_warning INTEGER NOT NULL DEFAULT 0,
  signed_by_name TEXT NULL,
  signed_by_emp TEXT NULL,
  signed_at TEXT NULL,
  signature_hash TEXT NULL,
  remarks TEXT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE paint_stage_dft_readings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  stage_record_id INTEGER NOT NULL,
  reading_no INTEGER NOT NULL,
  location_name TEXT NOT NULL,
  dft_um REAL NOT NULL,
  min_dft_um REAL NOT NULL,
  is_pass INTEGER NOT NULL DEFAULT 1,
  measured_by TEXT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE paint_colours (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  area TEXT NOT NULL,
  colour_name TEXT NOT NULL,
  pl_number TEXT NOT NULL,
  finish TEXT NOT NULL DEFAULT 'Gloss',
  is_standard TEXT NOT NULL,
  hex_color TEXT NOT NULL DEFAULT '#1e3a8a',
  coach_class TEXT NOT NULL DEFAULT 'ALL',
  notes TEXT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE paint_scheme_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  coach_type TEXT NOT NULL DEFAULT 'ALL',
  coach_class TEXT NOT NULL DEFAULT 'ALL',
  component_area TEXT NOT NULL,
  colour_id INTEGER NOT NULL,
  recommended_coats INTEGER NOT NULL DEFAULT 2,
  min_dft_total_um INTEGER NOT NULL DEFAULT 80,
  mandatory_do_not_paint INTEGER NOT NULL DEFAULT 0,
  notes TEXT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE coach_markings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  coach_id INTEGER NOT NULL,
  job_id INTEGER NULL,
  coach_number TEXT NOT NULL,
  owning_railway TEXT NOT NULL DEFAULT 'NFR / DHR',
  class_code TEXT NOT NULL DEFAULT 'I',
  compartment_words TEXT NULL,
  mechanical_code TEXT NOT NULL DEFAULT 'FCZ',
  seating_capacity INTEGER NOT NULL DEFAULT 18,
  tare_weight_t REAL NOT NULL DEFAULT 7.5,
  carrying_capacity_t REAL NOT NULL DEFAULT 1.5,
  return_date TEXT NOT NULL,
  drawing_ref TEXT NOT NULL DEFAULT 'CSC-970',
  confirmed_by_sse TEXT NULL,
  confirmed_at TEXT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE paint_materials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pl_number TEXT NOT NULL UNIQUE,
  material_name TEXT NOT NULL,
  category TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'litres',
  is_standard TEXT NOT NULL,
  current_stock REAL NOT NULL DEFAULT 0,
  reorder_level REAL NOT NULL DEFAULT 10,
  specification_notes TEXT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE paint_material_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  material_id INTEGER NOT NULL,
  job_id INTEGER NULL,
  stage_record_id INTEGER NULL,
  tx_type TEXT NOT NULL,
  qty REAL NOT NULL,
  batch_no TEXT NULL,
  issued_to_tech TEXT NULL,
  remarks TEXT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

  CREATE VIEW v_fleet_availability AS
    SELECT c.*, CASE WHEN c.status LIKE 'STATIC_RESTAURANT%' THEN c.status
      WHEN EXISTS (SELECT 1 FROM maintenance_logs m WHERE m.coach_id = c.id AND m.status IN ('In Progress', 'Pending', 'Under Inspection')) THEN 'Under Maintenance'
      ELSE 'Available' END AS availability_status FROM coaches c;
`);

const addEmployee = database.prepare('INSERT INTO employees (employee_id, name, email, phone, password, role, section) VALUES (?, ?, ?, ?, ?, ?, ?)');
addEmployee.run('SSE-CW-101', 'Rajesh Kumar (SSE C&W)', 'rajesh.cw@heritagex.rail', '9876543210', PASSWORD_HASH, 'SSE', 'Carriage & Wagon');
addEmployee.run('SSE-ELEC-102', 'Amit Sharma (SSE Electrical)', 'amit.elec@heritagex.rail', '9876543220', PASSWORD_HASH, 'SSE', 'Electrical');

const addStaff = database.prepare('INSERT INTO employees (employee_id, name, email, phone, password, role, section, shop_slug) VALUES (?, ?, ?, NULL, ?, ?, ?, ?)');
[
  ['IC-TDH-001', 'IC/TDH (Workshop In-Charge)', 'IC_TDH', 'Workshop', 'administration'],
  ['SSE-CWSHED-001', 'SSE C&W/TDH (Running Shed)', 'SSE_CW_SHED', 'Carriage & Wagon', 'cw-tdh-shed'],
  ['SSE-CWWS-001', 'SSE C&W/WS/TDH (Workshop)', 'SSE_CW_WS', 'Carriage & Wagon', 'carriage-wagon'],
  ['PCO-TDH-001', 'SSE/PCO/WS/TDH', 'PCO', 'Planning & Control', 'pco'],
  ['RPF-TDH-001', 'RPF Gate Duty (Tindharia)', 'RPF', 'Security', 'rpf'],
  ['SSE-MS-001', 'SSE Machine Shop', 'SSE', 'Machine Shop', 'machine-shop'],
  ['SSE-WLD-001', 'SSE Welding Shop', 'SSE', 'Welding Shop', 'welding'],
  ['DME-001', 'DME / Workshop Head', 'DME', 'Mechanical', 'administration'],
  ['DHR-Director', 'Rishav Chaudhary', 'DIRECTOR', 'Administration', 'administration'],
  ['SSE-PNT-001', 'Sunil Thapa', 'SSE_PAINT', 'Paint Shop', 'paint-shop'],
  ['ADMIN-001', 'R. Chettri', 'MASTER', 'Administration', 'administration'],
].forEach(([id, name, role, section, shop]) => addStaff.run(id, name, `${id.toLowerCase()}@heritagex.rail`, PASSWORD_HASH, role, section, shop));

// Seed testDb Paint procedures, stages, colours, and materials
database.exec(`
  INSERT INTO paint_procedures (id, name, manual_ref, description, total_stages) VALUES
  ('A', 'Procedure A (Heavy POH / Bare Metal)', '§1108', 'Intensive 9-stage procedure for coaches with extensive corrosion, wooden-bodied stock, or 48-54 month heavy POH cycle.', 9),
  ('C', 'Procedure C (Standard MOH / Light POH)', '§1109', '5-stage maintenance painting for MOH and intermediate POH overhauls with sound base paint.', 5),
  ('TOUCHUP', 'Touch-up & Lettering Only', '§1101', 'Minor spot paint repair, defect touch-ups, and lettering refresh.', 2);

  INSERT INTO paint_procedure_stages (procedure_id, stage_no, day_label, activity, products, is_standard, abrasive_grade, min_dft_um, min_cure_hours, sign_role) VALUES
  ('A', 1, 'Stage 1 (Strip & Clean)', 'Strip old paint to bare metal. Swab with petroleum-hydrocarbon solvent.', 'Paint Remover + Solvent', 'IS:1745', 'None', 0, 4, 'SSE_PAINT'),
  ('A', 2, 'Stage 2 (Primer Coat)', 'Apply one coat of red-oxide zinc-chromate primer.', 'Red-oxide zinc-chromate primer', 'IS:8662', 'None', 30, 16, 'SSE_PAINT'),
  ('A', 3, 'Stage 3 (Putty & Filler)', 'Apply synthetic knifing stopper/filler over entire surface.', 'Synthetic knifing stopper', 'IS:5083', 'None', 50, 12, 'SSE_PAINT'),
  ('A', 4, 'Stage 4 (Wet Flattening 1)', 'Wet rub-down filler and putty until flat.', 'Abrasive paper', 'IS:2824', '120 / 220', 0, 4, 'SSE_PAINT'),
  ('A', 5, 'Stage 5 (Undercoat)', 'Apply one full coat of synthetic enamel undercoat.', 'Synthetic enamel undercoat', 'IS:8662-93', 'None', 25, 12, 'SSE_PAINT'),
  ('A', 6, 'Stage 6 (Wet Flattening 2)', 'Fine wet rub-down of undercoat surface.', 'Abrasive paper', 'IS:2824', '320', 0, 4, 'SSE_PAINT'),
  ('A', 7, 'Stage 7 (First Finish Coat)', 'Apply first coat of synthetic enamel finishing paint.', 'Synthetic enamel finishing', 'IS:8662-93', 'None', 25, 16, 'SSE_PAINT'),
  ('A', 8, 'Stage 8 (Fine Flattening)', 'De-nib and flatten surface.', 'Abrasive paper', 'IS:2824', '400', 0, 4, 'SSE_PAINT'),
  ('A', 9, 'Stage 9 (Final Finish & Marking)', 'Apply second finish coat to mirror gloss. Execute lettering & markings.', 'Synthetic enamel finishing', 'IS:8662-93', 'None', 25, 24, 'SSE_PAINT');

  INSERT INTO paint_procedure_stages (procedure_id, stage_no, day_label, activity, products, is_standard, abrasive_grade, min_dft_um, min_cure_hours, sign_role) VALUES
  ('C', 1, 'Stage 1 (Clean & Spot Prime)', 'Clean, rub bad spots, spot prime bare metal.', 'Red-oxide primer', 'IS:8662', '120', 0, 8, 'SSE_PAINT'),
  ('C', 2, 'Stage 2 (Spot Putty)', 'Apply knifing stopper/putty to depressions.', 'Synthetic knifing stopper', 'IS:5083', 'None', 0, 8, 'SSE_PAINT'),
  ('C', 3, 'Stage 3 (Rub & Undercoat)', 'Rub down putty, apply synthetic enamel undercoat.', 'Synthetic enamel undercoat', 'IS:8662-93', '120 / 220', 25, 12, 'SSE_PAINT'),
  ('C', 4, 'Stage 4 (Flatten & 1st Finish)', 'Flatten undercoat, apply first finish coat.', 'Synthetic enamel finishing', 'IS:8662-93', '320', 25, 12, 'SSE_PAINT'),
  ('C', 5, 'Stage 5 (Final Finish & Markings)', 'Flatten with 400 paper, apply second finish coat & markings.', 'Synthetic enamel finishing', 'IS:8662-93', '400', 25, 24, 'SSE_PAINT');

  INSERT INTO paint_colours (area, colour_name, pl_number, finish, is_standard, hex_color, coach_class, notes) VALUES
  ('Exterior Body', 'Royal Blue', '7703-0210', 'Gloss', 'IS:5-1978 No. 216', '#1b3b6f', 'ALL', 'Exterior body livery'),
  ('Lining & Lettering', 'White / Pale Cream', '7703-0258', 'Gloss', 'IS:127-1950', '#f8fafc', 'ALL', 'Exterior lining and markings'),
  ('Underframe & Bogies', 'Black Japan Type B', '7703-0105', 'Gloss', 'IS:341-1973', '#111827', 'ALL', 'Underframe and bogies. No paint on bearing surfaces!'),
  ('Roof', 'Silver Grey / Aluminium', '7703-0300', 'Semi-Gloss', 'IS:2339-1963', '#94a3b8', 'ALL', 'Exterior roof'),
  ('Door Handles & Levers', 'Golden Yellow', '7703-0180', 'Gloss', 'IS:5-1978 No. 356', '#eab308', 'ALL', 'Grab handles');

  INSERT INTO paint_materials (pl_number, material_name, category, unit, is_standard, current_stock, reorder_level) VALUES
  ('7707-0409', 'Red-Oxide Zinc-Chromate Primer', 'Primer', 'litres', 'IS:8662-2004', 120.0, 30.0),
  ('7790-0157', 'Synthetic Knifing Stopper', 'Filler/Stopper', 'kg', 'IS:5083-1988', 85.0, 20.0),
  ('7719-0300', 'Oil of Turpentine', 'Chemical', 'litres', 'IS:533-1973', 95.0, 25.0),
  ('7703-0210', 'Synthetic Enamel Royal Blue', 'Finishing Paint', 'litres', 'IS:8662-1993', 150.0, 40.0),
  ('7703-0105', 'Black Japan Type B', 'Finishing Paint', 'litres', 'IS:341-1973', 180.0, 40.0),
  ('7703-0258', 'Synthetic Enamel White', 'Finishing Paint', 'litres', 'IS:8662-1993', 60.0, 15.0),
  ('7703-0180', 'Synthetic Enamel Golden Yellow', 'Finishing Paint', 'litres', 'IS:8662-1993', 35.0, 10.0),
  ('7703-0300', 'Aluminium Paint / Silver Grey', 'Finishing Paint', 'litres', 'IS:2339-1963', 80.0, 20.0);
`);
database.prepare('INSERT INTO coaches (coach_number, coach_type, built_year, built_at, brake_type, bearing_type, seating_capacity, is_heritage, status, current_section) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
  .run('26', 'FCZ', 1968, 'GKP', 'SCREW', 'BRASS', 18, 1, 'ACTIVE', 'Carriage & Wagon');

const addCoach = database.prepare('INSERT INTO coaches (coach_number, coach_type, built_year, built_at, brake_type, bearing_type, seating_capacity, is_heritage, status, current_section) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
addCoach.run('27', 'FCZ', 1989, 'JUDH', 'SCREW', 'ROLLER', 18, 1, 'ACTIVE', 'Carriage & Wagon');
addCoach.run('160', 'FCZ', 2000, 'KLK', null, null, null, 0, 'STATIC_RESTAURANT_NJP', 'Carriage & Wagon');
// Explicitly clear heritage_listed for the post-2000 coach (schema defaults to 1)
database.prepare('UPDATE coaches SET heritage_listed = 0 WHERE coach_number = ?').run('160');
database.prepare('INSERT INTO maintenance_logs (coach_id, section, description, status, priority, cost, remarks) VALUES (?, ?, ?, ?, ?, ?, ?)')
  .run(1, 'Carriage & Wagon', 'Bogie frame inspection', 'In Progress', 'High', 15000, 'Scheduled for pit line');
const addTemplate = database.prepare('INSERT INTO poh_checklist_templates (category, component, check_point, standard_criteria, display_order) VALUES (?, ?, ?, ?, ?)');
addTemplate.run('Coach Body & Shell', 'Window Frames & Glass', 'Inspect glass panes and seals', 'No cracks or leaks', 1);
addTemplate.run('Coach Body & Shell', 'Coach Body Panels', 'Inspect body panels', 'No corrosion', 2);
addTemplate.run('Underframe & Suspension', 'Suspension Springs', 'Inspect spring condition', 'No cracks', 3);

function normalizeSql(sql) {
  return sql
    .replace(/\bNOW\(\)/gi, 'CURRENT_TIMESTAMP')
    .replace(/\bCURDATE\(\)/gi, "date('now')")
    .replace(/DATE_SUB\(date\('now'\),\s*INTERVAL\s+(\d+)\s+DAY\)/gi, "date('now', '-$1 days')")
    .replace(/\s+FOR UPDATE\b/gi, '');
}

function query(sql, params = []) {
  try {
    const toBinding = (value) => value instanceof Date ? value.toISOString().replace('T', ' ').replace('Z', '') : value;
    let parameterIndex = 0;
    const bindings = [];
    const expandedSql = normalizeSql(sql).replace(/\?/g, () => {
      const value = params[parameterIndex++];
      if (!Array.isArray(value)) {
        bindings.push(toBinding(value));
        return '?';
      }
      bindings.push(...value.map(toBinding));
      return value.length ? value.map(() => '?').join(', ') : 'NULL';
    });
    const statement = database.prepare(expandedSql);
    if (/^(SELECT|WITH|PRAGMA|EXPLAIN)\b/i.test(expandedSql.trim())) return Promise.resolve([statement.all(...bindings)]);
    const result = statement.run(...bindings);
    return Promise.resolve([{ insertId: Number(result.lastInsertRowid), affectedRows: result.changes }]);
  } catch (error) {
    if (/UNIQUE constraint failed/i.test(error.message)) error.code = 'ER_DUP_ENTRY';
    return Promise.reject(error);
  }
}

const connection = {
  query,
  beginTransaction: async () => database.exec('BEGIN'),
  commit: async () => database.exec('COMMIT'),
  rollback: async () => { try { database.exec('ROLLBACK'); } catch (_) { } },
  release: () => { }
};

module.exports = { query, getConnection: async () => connection };
