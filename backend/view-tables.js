require('dotenv').config();
const mysql = require('mysql2/promise');

async function viewTables() {
  const dbName = process.env.DB_NAME || 'heritagex';
  const filter = (process.argv[2] || '').toLowerCase();

  console.log(`\n🔍 Connecting to MySQL database: '${dbName}'...`);
  if (filter) {
    console.log(`🎯 Filter active: Showing only tables containing '${filter}'\n`);
  } else {
    console.log('');
  }

  let connection;
  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD,
      database: dbName,
      port: Number(process.env.DB_PORT || 3306)
    });

    const [allTables] = await connection.query('SHOW TABLES');

    if (allTables.length === 0) {
      console.log(`⚠️ No tables found in database '${dbName}'.`);
      return;
    }

    // Filter tables if an argument was passed (e.g., 'poh')
    const filteredTables = allTables.filter((t) => {
      const name = Object.values(t)[0].toLowerCase();
      return filter ? name.includes(filter) : true;
    });

    if (filteredTables.length === 0) {
      console.log(`⚠️ No tables matching '${filter}' were found in '${dbName}'.`);
      console.log(`Existing tables in database: ${allTables.map((t) => Object.values(t)[0]).join(', ')}`);
      return;
    }

    console.log(`✅ Found ${filteredTables.length} matching table(s) in '${dbName}':\n`);

    for (const t of filteredTables) {
      const tableName = Object.values(t)[0];
      try {
        const [columns] = await connection.query(`DESCRIBE \`${tableName}\``);
        
        let rows = [];
        let rowCount = 0;
        try {
          const [data] = await connection.query(`SELECT * FROM \`${tableName}\` LIMIT 10`);
          rows = data;
          const [countResult] = await connection.query(`SELECT COUNT(*) AS total FROM \`${tableName}\``);
          rowCount = countResult[0].total;
        } catch (e) {
          rowCount = 'N/A';
        }

        console.log(`═════════════════════════════════════════════════════════════════════`);
        console.log(`📋 TABLE / VIEW: ${tableName.toUpperCase()} (Total Rows: ${rowCount})`);
        console.log(`═════════════════════════════════════════════════════════════════════`);
        
        console.log(`\n--- Schema Structure ---`);
        console.table(
          columns.map((col) => ({
            Field: col.Field,
            Type: col.Type,
            Null: col.Null,
            Key: col.Key,
            Default: col.Default
          }))
        );

        if (rows.length > 0) {
          console.log(`\n--- Sample Data (First ${rows.length} rows) ---`);
          console.table(rows);
        } else {
          console.log(`\n(Table currently has 0 rows / empty)`);
        }
        console.log('\n');
      } catch (tableError) {
        console.log(`═════════════════════════════════════════════════════════════════════`);
        console.log(`⚠️ TABLE / VIEW: ${tableName.toUpperCase()} (Error inspecting entity)`);
        console.log(`   ${tableError.message}`);
        console.log(`═════════════════════════════════════════════════════════════════════\n`);
      }
    }
  } catch (error) {
    console.error('❌ Failed to view tables:', error.message);
  } finally {
    if (connection) await connection.end();
  }
}

viewTables();
