-- 004: IC/TDH creates SSE / PCO / RPF logins from the frontend (existing MySQL databases)
ALTER TABLE employees ADD COLUMN designation VARCHAR(100) NULL;
ALTER TABLE employees ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1;
ALTER TABLE employees ADD COLUMN created_by_id INT NULL;
