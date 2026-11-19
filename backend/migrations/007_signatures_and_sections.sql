-- 007: Signatures and section preference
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

