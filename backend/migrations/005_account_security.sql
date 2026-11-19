-- 005: My Account - OTP password change, password history, forced first-login change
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
