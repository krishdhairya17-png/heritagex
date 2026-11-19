-- 006: technician register, daily work report (DPR), technician loans, work catalog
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
