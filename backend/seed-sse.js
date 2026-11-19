require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

const accounts = [
  // 1. Carriage & Wagon Section
  {
    employee_id: 'SSE-CW-101',
    name: 'Rajesh Kumar (SSE C&W)',
    email: 'rajesh.cw@heritagex.rail',
    phone: '9876543210',
    password: 'password123',
    role: 'SSE',
    section: 'Carriage & Wagon'
  },
  {
    employee_id: 'SSE-CW-TEST',
    name: 'SSE C&W (Tester)',
    email: 'sse.cw@heritagex.com',
    phone: '9876543211',
    password: 'password123',
    role: 'SSE',
    section: 'Carriage & Wagon'
  },

  // 2. Electrical Section
  {
    employee_id: 'SSE-ELEC-102',
    name: 'Amit Sharma (SSE Electrical)',
    email: 'amit.elec@heritagex.rail',
    phone: '9876543220',
    password: 'password123',
    role: 'SSE',
    section: 'Electrical'
  },
  {
    employee_id: 'SSE-ELEC-TEST',
    name: 'SSE Electrical (Tester)',
    email: 'sse.elec@heritagex.com',
    phone: '9876543221',
    password: 'password123',
    role: 'SSE',
    section: 'Electrical'
  },

  // 3. Mechanical Section
  {
    employee_id: 'SSE-MECH-103',
    name: 'Vikas Verma (SSE Mechanical)',
    email: 'vikas.mech@heritagex.rail',
    phone: '9876543230',
    password: 'password123',
    role: 'SSE',
    section: 'Mechanical'
  },
  {
    employee_id: 'SSE-MECH-TEST',
    name: 'SSE Mechanical (Tester)',
    email: 'sse.mech@heritagex.com',
    phone: '9876543231',
    password: 'password123',
    role: 'SSE',
    section: 'Mechanical'
  },

  // 4. Admin / Overall Workshop Manager
  {
    employee_id: 'ADMIN-001',
    name: 'Workshop In-Charge (Admin)',
    email: 'admin@heritagex.com',
    phone: '9876543299',
    password: 'password123',
    role: 'ADMIN',
    section: 'Carriage & Wagon'
  }
];

async function seedSSEAccounts() {
  console.log('Connecting to MySQL database...');
  let connection;
  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD,
      port: Number(process.env.DB_PORT || 3306),
      database: process.env.DB_NAME || 'heritagex'
    });

    console.log(`Hashing password 'password123' and inserting ${accounts.length} SSE/Admin accounts...\n`);

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash('password123', salt);

    for (const acc of accounts) {
      await connection.query(
        `INSERT INTO employees (employee_id, name, email, phone, password, role, section)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE 
           name = VALUES(name),
           phone = VALUES(phone),
           password = VALUES(password),
           role = VALUES(role),
           section = VALUES(section)`,
        [acc.employee_id, acc.name, acc.email, acc.phone, hashedPassword, acc.role, acc.section]
      );
      console.log(`  ✅ [${acc.role}] Section: ${acc.section}`);
      console.log(`     Email:       ${acc.email}`);
      console.log(`     Employee ID: ${acc.employee_id}`);
      console.log(`     Password:    password123\n`);
    }

    console.log('🎉 All SSE & Admin test accounts created/updated successfully!');
  } catch (error) {
    console.error('❌ Failed to seed accounts:', error.message);
    process.exit(1);
  } finally {
    if (connection) await connection.end();
  }
}

seedSSEAccounts();
