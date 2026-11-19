/**
 * Brings an existing MySQL database up to date on every server start, so nobody has to run migrations by hand:
 *  - employees.designation / is_active / created_by_id  (User Management)
 *  - calendar_files, notifications, office memos, shop materials, extensions, Annexure 3 tables
 * Safe to run repeatedly. Skipped for the in-memory test database.
 */
const fs = require('fs');
const path = require('path');
const db = require('../config/db');

const EMPLOYEE_COLUMNS = [
  ['designation', 'VARCHAR(100) NULL'],
  ['is_active', 'TINYINT(1) NOT NULL DEFAULT 1'],
  ['created_by_id', 'INT NULL'],
  ['must_change_password', 'TINYINT(1) NOT NULL DEFAULT 0'],
  ['pwd_changed_at', 'BIGINT NULL'],
  ['active_section', "VARCHAR(20) NOT NULL DEFAULT 'workshop'"],
  ['shop_slug', "VARCHAR(60) NULL"],
];

const COACH_COLUMNS = [
  ['heritage_listed', 'TINYINT(1) NOT NULL DEFAULT 1'],
  ['unesco_permission_ref', 'VARCHAR(255) NULL'],
  ['unesco_permission_file', 'VARCHAR(255) NULL'],
  ['interior_scheme_notes', 'TEXT NULL'],
];

const DPR_LINE_COLUMNS = [
  ['paint_stage_id', 'INT NULL'],
  ['dft_um', 'REAL NULL'],
  ['coats', 'INT NULL'],
  ['abrasive_grade', 'VARCHAR(50) NULL'],
  ['area_m2', 'REAL NULL'],
  ['measured_value', 'REAL NULL'],
  ['unit', 'VARCHAR(50) NULL'],
  ['limit_status', 'VARCHAR(50) NULL'],
];

async function columnExists(table, column) {
  const [rows] = await db.query(
    'SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?', [table, column]);
  return Number(rows[0].n) > 0;
}

async function ensureSchema() {
  if (process.env.NODE_ENV === 'test') return;
  try {
    for (const [col, ddl] of EMPLOYEE_COLUMNS) {
      if (!(await columnExists('employees', col))) {
        await db.query(`ALTER TABLE employees ADD COLUMN ${col} ${ddl}`);
        console.log(`Database updated: employees.${col} added.`);
      }
    }
    for (const [col, ddl] of COACH_COLUMNS) {
      if (!(await columnExists('coaches', col))) {
        await db.query(`ALTER TABLE coaches ADD COLUMN ${col} ${ddl}`);
        console.log(`Database updated: coaches.${col} added.`);
      }
    }
    if (await columnExists('dpr_lines', 'id')) {
      for (const [col, ddl] of DPR_LINE_COLUMNS) {
        if (!(await columnExists('dpr_lines', col))) {
          await db.query(`ALTER TABLE dpr_lines ADD COLUMN ${col} ${ddl}`);
          console.log(`Database updated: dpr_lines.${col} added.`);
        }
      }
    }
    for (const name of ['003_backend_modules.sql', '005_account_security.sql', '006_shop_ops.sql', '007_signatures_and_sections.sql', '008_paint_shop.sql']) {
      const file = path.join(__dirname, '..', 'migrations', name);
      if (!fs.existsSync(file)) continue;
      const statements = fs.readFileSync(file, 'utf8').split(';').map((s) => s.replace(/^\s*--.*$/gm, '').trim()).filter(Boolean);
      for (const sql of statements) await db.query(sql); // every statement is CREATE TABLE IF NOT EXISTS
    }

    // Ensure Director account exists with the specified credentials
    try {
      const [existingDir] = await db.query("SELECT id FROM employees WHERE employee_id = 'DHR-Director'");
      const bcrypt = require('bcryptjs');
      const dirHash = await bcrypt.hash('Dhr@1889', 10);
      if (!existingDir || existingDir.length === 0) {
        await db.query(`
          INSERT INTO employees (employee_id, name, email, phone, password, role, section, shop_slug, designation, is_active, must_change_password)
          VALUES ('DHR-Director', 'Rishav Chaudhary', 'director@dhr.in', NULL, ?, 'DIRECTOR', 'Administration', 'administration', 'Director, Darjeeling Himalayan Railway', 1, 0)
        `, [dirHash]);
        console.log('Database updated: Seeded DHR-Director (Rishav Chaudhary).');
      } else {
        await db.query(`
          UPDATE employees 
          SET name = 'Rishav Chaudhary', password = ?, role = 'DIRECTOR', section = 'Administration', shop_slug = 'administration', designation = 'Director, Darjeeling Himalayan Railway', is_active = 1
          WHERE employee_id = 'DHR-Director'
        `, [dirHash]);
      }
    } catch (dirErr) {
      console.warn('Could not ensure DHR-Director account:', dirErr.message);
    }

    // Ensure Paint Shop SSE account exists
    try {
      const [existingPnt] = await db.query("SELECT id FROM employees WHERE employee_id = 'SSE-PNT-001'");
      const bcrypt = require('bcryptjs');
      const pntHash = await bcrypt.hash('heritagex123', 10);
      if (!existingPnt || existingPnt.length === 0) {
        await db.query(`
          INSERT INTO employees (employee_id, name, email, phone, password, role, section, shop_slug, designation, is_active, must_change_password)
          VALUES ('SSE-PNT-001', 'Sunil Thapa', 'sse.paint@heritagex.rail', '9876543235', ?, 'SSE_PAINT', 'Paint Shop', 'paint-shop', 'Senior Section Engineer, Paint Shop', 1, 0)
        `, [pntHash]);
        console.log('Database updated: Seeded SSE-PNT-001 (Sunil Thapa).');
      } else {
        await db.query(`
          UPDATE employees 
          SET role = 'SSE_PAINT', section = 'Paint Shop', shop_slug = 'paint-shop'
          WHERE employee_id = 'SSE-PNT-001'
        `);
      }
    } catch (pntErr) {
      console.warn('Could not ensure SSE-PNT-001 account:', pntErr.message);
    }

    // Ensure initial technicians exist across shops
    try {
      if (await columnExists('technicians', 'id')) {
        const [techRows] = await db.query('SELECT COUNT(*) AS n FROM technicians');
        if (Number(techRows[0].n) === 0) {
          const SEED_TECHS = [
            ['TDH-CW-0001', 'B. Gurung', 'Fitter', 'Master Fitter Grade I', 'carriage-wagon', 'Active'],
            ['TDH-CW-0002', 'D. Rai', 'Fitter', 'Senior Fitter Grade II', 'carriage-wagon', 'Active'],
            ['TDH-CW-0003', 'M. Chettri', 'Multiskilled technician', 'Technician Grade I', 'carriage-wagon', 'Active'],
            ['TDH-MC-0001', 'S. Tamang', 'Machinist', 'Senior Turner / Machinist', 'machine-shop', 'Active'],
            ['TDH-MC-0002', 'P. Lama', 'Machinist', 'Milling & Lathe Operator', 'machine-shop', 'Active'],
            ['TDH-WLD-0001', 'B. Sharma', 'Welder', 'IRS Certified Boiler Welder', 'welding', 'Active'],
            ['TDH-WLD-0002', 'K. Pradhan', 'Welder', 'Underframe Arc Welder', 'welding', 'Active'],
            ['TDH-CPT-0001', 'R. Chettri', 'Carpenter', 'Master Coach Carpenter', 'carpenter', 'Active'],
            ['TDH-CPT-0002', 'A. Subba', 'Carpenter', 'Joinery & Floor Specialist', 'carpenter', 'Active'],
            ['TDH-PNT-0001', 'N. Chettri', 'Painter', 'Master Coach Finisher', 'paint-shop', 'Active'],
            ['TDH-PNT-0002', 'R. Thapa', 'Painter', 'Spray Painter & Lettering', 'paint-shop', 'Active'],
            ['TDH-ELC-0001', 'M. Gurung', 'Electrician', 'Train Lighting Specialist', 'electrical', 'Active'],
            ['TDH-WHL-0001', 'T. Lepcha', 'Multiskilled technician', 'Wheel Press & Axle Examiner', 'wheel-shop', 'Active']
          ];
          for (const [code, name, trade, skill, slug, status] of SEED_TECHS) {
            await db.query(
              'INSERT INTO technicians (tech_code, name, trade, skill_level, home_shop_slug, status) VALUES (?, ?, ?, ?, ?, ?)',
              [code, name, trade, skill, slug, status]
            );
          }
          console.log(`Database updated: Seeded ${SEED_TECHS.length} standard shop technicians.`);
        }
      }
    } catch (techErr) {
      console.warn('Could not ensure technicians seed:', techErr.message);
    }

    console.log('Database schema is up to date.');
  } catch (err) {
    console.error('Database schema check FAILED - run backend/migrations/*.sql manually:', err.message);
  }
}
module.exports = { ensureSchema };
