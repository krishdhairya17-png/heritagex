const express = require('express');
const router = express.Router();
const db = require('../config/db');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const { authLimiter } = require('../middleware/rateLimiter');

const JWT_SECRET = process.env.JWT_SECRET || 'heritagex_jwt_secret_key_default';

// Setup email transporter helper (Gmail SMTP with App Password)
function getTransporter() {
  // Integration tests verify persistence and response handling without making an
  // external Gmail request.
  if (process.env.NODE_ENV === 'test') {
    return null;
  }
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    return null;
  }
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });
}

// Helper to mask email for privacy in client responses (e.g. ra****@heritagex.rail)
function maskEmail(email) {
  if (!email || !email.includes('@')) return email;
  const [local, domain] = email.split('@');
  if (local.length <= 2) return `${local[0]}*@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.max(local.length - 2, 3))}@${domain}`;
}

// 1. REQUEST OTP ROUTE
router.post('/send-otp', authLimiter, async (req, res) => {
  try {
    const { identifier } = req.body; // email, phone, or employee_id
    if (!identifier) {
      return res.status(400).json({ error: 'Please provide your email, phone number, or employee ID' });
    }

    // Check if employee exists by email, phone, or employee_id
    const [users] = await db.query(
      'SELECT * FROM employees WHERE email = ? OR phone = ? OR employee_id = ?', 
      [identifier, identifier, identifier]
    );

    if (users.length === 0) {
      return res.status(404).json({ error: 'No employee found with this email, phone, or employee ID.' });
    }

    const employee = users[0];
    const targetEmail = employee.email;

    if (!targetEmail) {
      return res.status(400).json({ error: 'No registered email found for this employee.' });
    }

    // Generate 6-digit OTP and set 5-minute expiry
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    // Save OTP to database tied to the user's input identifier
    await db.query(
      'INSERT INTO user_otps (identifier, otp, expires_at) VALUES (?, ?, ?)',
      [identifier, otp, expiresAt]
    );

    const masked = maskEmail(targetEmail);
    const transporter = getTransporter();

    if (transporter) {
      await transporter.sendMail({
        from: `"HeritageX Workshop" <${process.env.EMAIL_USER}>`,
        to: targetEmail,
        subject: 'HeritageX Workshop - Login OTP',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 500px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
            <h2 style="color: #1e3a8a; text-align: center; margin-bottom: 20px;">HeritageX Workshop</h2>
            <p style="font-size: 15px; color: #334155;">Hello <strong>${employee.name}</strong>,</p>
            <p style="font-size: 14px; color: #475569;">Your one-time login verification code is:</p>
            <div style="text-align: center; margin: 25px 0;">
              <span style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #1e3a8a; background: #e0e7ff; padding: 12px 28px; border-radius: 8px; display: inline-block;">${otp}</span>
            </div>
            <p style="color: #64748b; font-size: 13px; text-align: center;">This code is valid for <strong>5 minutes</strong>. Never share this code with anyone.</p>
            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;">
            <p style="color: #94a3b8; font-size: 11px; text-align: center;">Indian Railways Heritage Workshop Management System</p>
          </div>
        `,
        text: `Hello ${employee.name},\n\nYour HeritageX Workshop login OTP is: ${otp}.\nIt is valid for 5 minutes.\n\nNever share this code with anyone.`
      });
      console.log(`[Email Sent] OTP successfully sent to ${targetEmail} for employee ${employee.employee_id}`);
    } else {
      console.warn(`[OTP Generated] Note: EMAIL_USER or EMAIL_PASS not set in .env. Real email not sent.`);
      console.log(`🔑 [Mock Email OTP] Employee: ${employee.name} | Sent To: ${targetEmail} | OTP: ${otp}`);
    }

    res.json({ 
      message: `OTP sent successfully to your registered email (${masked})`,
      destination: masked
    });
  } catch (error) {
    console.error('Error sending OTP:', error);
    res.status(500).json({ error: 'Failed to send OTP' });
  }
});

// 2. VERIFY OTP ROUTE
router.post('/verify-otp', authLimiter, async (req, res) => {
  try {
    const { identifier, otp } = req.body;
    if (!identifier || !otp) {
      return res.status(400).json({ error: 'Identifier and OTP are required' });
    }

    // Check if valid, unexpired OTP exists
    const [records] = await db.query(
      'SELECT * FROM user_otps WHERE identifier = ? AND otp = ? AND expires_at > NOW() ORDER BY created_at DESC LIMIT 1',
      [identifier, otp]
    );

    if (records.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired OTP.' });
    }

    // Fetch employee data
    const [users] = await db.query(
      'SELECT * FROM employees WHERE email = ? OR phone = ? OR employee_id = ?', 
      [identifier, identifier, identifier]
    );
    const user = users[0];

    // Delete used OTP
    await db.query('DELETE FROM user_otps WHERE identifier = ?', [identifier]);

    // Issue JWT token with complete employee payload
    const token = jwt.sign(
      {
        id: user.id,
        employee_id: user.employee_id,
        name: user.name,
        role: user.role,
        section: user.section,
        email: user.email
      },
      JWT_SECRET,
      { expiresIn: '8h' }
    );

    res.json({
      message: 'Login successful!',
      token,
      user: {
        id: user.id,
        employee_id: user.employee_id,
        name: user.name,
        role: user.role,
        section: user.section,
        email: user.email,
        phone: user.phone
      }
    });
  } catch (error) {
    console.error('Error verifying OTP:', error);
    res.status(500).json({ error: 'Failed to verify OTP' });
  }
});

module.exports = router;
