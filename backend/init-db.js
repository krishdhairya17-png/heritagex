require('dotenv').config();
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

async function initDB() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  
  if (!fs.existsSync(schemaPath)) {
    console.error('❌ Error: schema.sql file not found!');
    process.exit(1);
  }

  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  console.log('Connecting to MySQL using credentials from .env...');
  let connection;
  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD,
      port: Number(process.env.DB_PORT || 3306),
      multipleStatements: true
    });

    console.log('Executing schema.sql...');
    await connection.query(schemaSql);

    // Verify seed records
    const [empCount] = await connection.query('SELECT COUNT(*) as count FROM heritagex.employees');
    const [coachCount] = await connection.query('SELECT COUNT(*) as count FROM heritagex.coaches');
    const [templateCount] = await connection.query('SELECT COUNT(*) as count FROM heritagex.poh_checklist_templates');
    const [workerCount] = await connection.query('SELECT COUNT(*) as count FROM heritagex.coach_shop_workers');
    const [memoCount] = await connection.query('SELECT COUNT(*) as count FROM heritagex.inter_shop_memos');

    console.log('\n✅ Success: Database tables and seed data initialized successfully!');
    console.log(`   - Employees: ${empCount[0].count} account(s) loaded (SSE-CW-101 ready)`);
    console.log(`   - Coaches: ${coachCount[0].count} coach(es) loaded`);
    console.log(`   - Coach Shop Staff: ${workerCount[0].count} technician(s) loaded across C&W shops`);
    console.log(`   - POH Checklist: ${templateCount[0].count} component items loaded`);
    console.log(`   - Inter-Shop Memos: ${memoCount[0].count} memo(s) loaded\n`);
  } catch (error) {
    console.error('❌ Failed to initialize database:', error.message);
    process.exit(1);
  } finally {
    if (connection) await connection.end();
  }
}

initDB();
