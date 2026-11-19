-- For an EXISTING MySQL database (running `npm run init-db` instead re-creates everything from schema.sql and wipes data).
-- Run once. If a column already exists, skip that statement.
USE heritagex;
ALTER TABLE employees ADD COLUMN shop_slug VARCHAR(50) NULL;
ALTER TABLE inter_shop_memos ADD COLUMN defect_id INT NULL;
-- Then create the tables work_calendars, coach_shop_assignments, workshop_visits, visit_signatures,
-- coach_examinations, coach_defects and insert the new employees: copy the matching blocks from backend/schema.sql
-- (section "C&W workflow"), omitting the DROP statements and the seed examinations if you have real records.
