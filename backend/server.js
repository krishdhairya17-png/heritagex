const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Trust Railway / reverse proxy headers (required by express-rate-limit in production)
app.set('trust proxy', 1);

// Middleware
const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean);
app.use(
  cors(
    allowedOrigins.length > 0
      ? { origin: allowedOrigins, credentials: true }
      : undefined
  )
);
app.use(express.json());

// Server health check (must stay before authenticated /api routers and rate limiting)
app.get(['/', '/api/health'], (req, res) => {
  res.json({ message: 'HeritageX API is running', status: 'ok' });
});

// Rate limiter middleware
const { apiLimiter } = require('./middleware/rateLimiter');
app.use('/api', apiLimiter);

// Route files
const authRoutes = require('./routes/authRoutes');
const coachRoutes = require('./routes/coachRoutes');
const maintenanceRoutes = require('./routes/maintenanceRoutes');
const employeeRoutes = require('./routes/employeeRoutes');
const pohRoutes = require('./routes/pohRoutes');
const otpAuthRoutes = require('./routes/otpAuthRoutes');
const memoRoutes = require('./routes/memoRoutes');
const calendarRoutes = require('./routes/calendarRoutes');
const directoryRoutes = require('./routes/directoryRoutes');
const holdingRoutes = require('./routes/holdingRoutes');
const examinationRoutes = require('./routes/examinationRoutes');
const defectRoutes = require('./routes/defectRoutes');
const passportRoutes = require('./routes/passportRoutes');
const visitRoutes = require('./routes/visitRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const officeMemoRoutes = require('./routes/officeMemoRoutes');
const materialRoutes = require('./routes/materialRoutes');
const extensionRoutes = require('./routes/extensionRoutes');
const formRoutes = require('./routes/formRoutes');
const userAdminRoutes = require('./routes/userAdminRoutes');
const accountRoutes = require('./routes/accountRoutes');
const shopOps = require('./routes/shopOpsRoutes');
const operationsRoutes = require('./routes/operationsRoutes');
const paintShopRoutes = require('./routes/paintShopRoutes');

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/auth', otpAuthRoutes);
app.use('/api/operations', operationsRoutes);
app.use('/api/coaches', coachRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/employee', employeeRoutes);
app.use('/api/poh', pohRoutes);
app.use('/api/memos', memoRoutes);
app.use('/api/calendar', calendarRoutes);
app.use('/api/directory', directoryRoutes);
app.use('/api/holding', holdingRoutes);
app.use('/api/examinations', examinationRoutes);
app.use('/api/defects', defectRoutes);
app.use('/api/passport', passportRoutes);
app.use('/api/visits', visitRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/office-memos', officeMemoRoutes);
app.use('/api/materials', materialRoutes);
app.use('/api/extensions', extensionRoutes);
app.use('/api/forms', formRoutes);
app.use('/api/users', userAdminRoutes);
app.use('/api/account', accountRoutes);
app.use('/api/shop-ops/:slug', shopOps.shopRouter);
app.use('/api', shopOps.globalRouter);
app.use('/api/paint-shop', paintShopRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Error handler
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON payload in request body' });
  }
  console.error('Unhandled error:', err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

const db = require('./config/db');

const server = app.listen(PORT, '0.0.0.0', async () => {
  console.log(`Server is running on http://0.0.0.0:${PORT}`);
  try {
    const connection = await db.getConnection();
    console.log('Database connected successfully.');
    connection.release();
    await require('./lib/ensureSchema').ensureSchema();
  } catch (err) {
    console.warn('Database connection warning:', err.message);
  }
});

// Graceful shutdown
const shutdown = (signal) => {
  console.log(`\nReceived ${signal}. Shutting down server gracefully...`);
  server.close(() => {
    console.log('HTTP server closed.');
    process.exit(0);
  });
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
