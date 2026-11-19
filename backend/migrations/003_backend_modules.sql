-- 003: calendar PDF storage, notifications, office memos, shop materials, MOH/POH extensions, Annexure 3 forms (MySQL)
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
