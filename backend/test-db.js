const db = require('./config/db');

async function testConnection() {
    try {
        const [rows] = await db.query("SELECT COUNT(*) AS totalCoaches FROM coaches");
        console.log("SUCCESS: Connected to the database successfully!");
        console.log(`Total coaches found in 'heritagex' database: ${rows[0].totalCoaches}`);
        process.exit(0);
    } catch (error) {
        console.error("ERROR: Failed to connect or query the database:", error.message);
        process.exit(1);
    }
}

testConnection();