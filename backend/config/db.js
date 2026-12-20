require('dotenv').config();

const mysql = require('mysql2');

// The automated API suite runs against an isolated, in-memory database. Runtime
// environments continue to use the configured MySQL database without fallback.
if (process.env.NODE_ENV === 'test') {
  module.exports = require('./testDb');
  return;
}

const pool = mysql.createPool({
  host: process.env.DB_HOST || process.env.MYSQLHOST || 'localhost',
  user: process.env.DB_USER || process.env.MYSQLUSER || 'root',
  password: process.env.DB_PASSWORD || process.env.MYSQLPASSWORD,
  database: process.env.DB_NAME || process.env.MYSQLDATABASE || 'heritagex',
  port: Number(process.env.DB_PORT || process.env.MYSQLPORT || 3306),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  decimalNumbers: true
}).promise();

module.exports = pool;
