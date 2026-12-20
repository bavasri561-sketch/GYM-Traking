import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { dbQuery } from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';
import { validEmail, otpConfig, maskEmail, createVerificationTicket, readVerificationTicket, issueEmailOtp, verifyEmailOtp } from '../services/emailOtp.js';

const router = express.Router();

// Email-only activation. Registration and a password-verified pending login
// issue a scoped ticket; a numeric user ID by itself never permits resend.
function activationResponse(user, config, delivery) {
  return {
    status: 'pending_otp', userId: user.id,
    verificationTicket: createVerificationTicket(user.id, config.secret),
    maskedEmail: maskEmail(user.email), deliverySent: delivery.sent,
    retryAfter: delivery.retryAfter, message: delivery.message
  };
}

async function pendingUserFromTicket(ticket, config) {
  const id = readVerificationTicket(ticket, config.secret);
  if (!id) return null;
  const [user] = await dbQuery("SELECT id,email,role,status FROM users WHERE id=? AND status='pending_otp' AND role IN ('member','trainer')", [id]);
  return user && validEmail(user.email) ? user : null;
}

// 1. REGISTER USER
router.post('/register', async (req, res, next) => {
  const body = req.body || {};
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const { password } = body;
  const role = body.role || 'member';
  if (!name || name.length > 100 || !validEmail(email) || phone.length > 20 || typeof password !== 'string') {
    return res.status(400).json({ success: false, message: 'Full name, valid email and password are required. Phone is optional.' });
  }
  if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8}$/.test(password)) {
    return res.status(400).json({ success: false, message: 'Password must be exactly 8 characters, including uppercase, lowercase, number and special character.' });
  }
  if (!['member', 'trainer'].includes(role) || email === FIXED_ADMIN_EMAIL) {
    return res.status(403).json({ success: false, message: 'This account type or email cannot be registered.' });
  }

  try {
    const config = otpConfig(); // fail before creating an account if email service is not configured
    const existing = await dbQuery('SELECT id FROM users WHERE LOWER(email)=? OR (? <> ? AND phone=?)', [email, phone, '', phone]);
    if (existing.length) return res.status(409).json({ success: false, message: 'Account already exists. Sign in to complete verification if needed.' });
    const hash = await bcrypt.hash(password, 10);
    let result;
    try {
      result = await dbQuery(
        "INSERT INTO users (name,email,phone,password_hash,role,status) VALUES (?,?,?,?,?,'pending_otp')",
        [name, email, phone || null, hash, role]
      );
    } catch (error) {
      if (/CONSTRAINT|ER_DUP_ENTRY/i.test(String(error.code || '') + ' ' + error.message)) {
        return res.status(409).json({ success: false, message: 'Account already exists. Sign in to complete verification if needed.' });
      }
      throw error;
    }
    const user = { id: result.insertId, email, role, status: 'pending_otp' };
    const delivery = await issueEmailOtp(user, config);
    // A provider outage leaves a recoverable pending account, never an
    // activated account or misleading "sent" success response.
    return res.status(201).json({ success: true, ...activationResponse(user, config, delivery) });
  } catch (error) { next(error); }
});

// 2. VERIFY OTP
router.post('/verify-otp', async (req, res, next) => {
  try {
    const config = otpConfig();
    const user = await pendingUserFromTicket(req.body?.verificationTicket, config);
    if (!user) return res.status(400).json({ success: false, message: 'Verification session expired. Sign in again to continue.' });
    const result = await verifyEmailOtp(user, req.body?.code, config);
    if (!result.ok) return res.status(400).json({ success: false, message: result.message });
    try {
      await dbQuery("INSERT INTO notifications (user_id,title,message,type) VALUES (?, 'Welcome to Pulse Gym!', 'Your account has been verified and activated.', 'general')", [user.id]);
    } catch { /* Activation succeeded even if a welcome notification fails. */ }
    res.json({ success: true, message: 'Email verified. Your account is active. Please sign in.' });
  } catch (error) { next(error); }
});

// 3. FIXED ADMIN LOGIN
const FIXED_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin1@gmail.com').trim().toLowerCase();
const FIXED_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin1234';

router.post('/admin-login', async (req, res, next) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      success: false,
      message: 'Admin email and password are required.'
    });
  }

  if (email.trim().toLowerCase() !== FIXED_ADMIN_EMAIL || password !== FIXED_ADMIN_PASSWORD) {
    return res.status(401).json({
      success: false,
      message: 'Invalid administrator credentials.'
    });
  }

  try {
    let rows = await dbQuery('SELECT * FROM users WHERE email = ?', [FIXED_ADMIN_EMAIL]);
    let admin = rows[0];
    const fixedHash = await bcrypt.hash(FIXED_ADMIN_PASSWORD, 10);

    if (!admin) {
      const insertRes = await dbQuery(`
        INSERT INTO users (name, email, phone, password_hash, role, status)
        VALUES (?, ?, ?, ?, 'admin', 'active')
      `, ['System Administrator', FIXED_ADMIN_EMAIL, null, fixedHash]);
      rows = await dbQuery('SELECT * FROM users WHERE id = ?', [insertRes.insertId]);
      admin = rows[0];
    } else {
      await dbQuery(`
        UPDATE users
        SET name = ?, email = ?, password_hash = ?, role = 'admin', status = 'active'
        WHERE id = ?
      `, ['System Administrator', FIXED_ADMIN_EMAIL, fixedHash, admin.id]);
      rows = await dbQuery('SELECT * FROM users WHERE id = ?', [admin.id]);
      admin = rows[0];
    }

    const tokenSecret = process.env.JWT_SECRET || 'pulse_gym_ultra_secure_secret_2026';
    const token = jwt.sign(
      { id: admin.id, name: admin.name, email: FIXED_ADMIN_EMAIL, phone: admin.phone, role: 'admin' },
      tokenSecret,
      { expiresIn: '7d' }
    );

    return res.json({
      success: true,
      message: 'Administrator login successful!',
      token,
      user: {
        id: admin.id,
        name: admin.name,
        email: FIXED_ADMIN_EMAIL,
        phone: admin.phone,
        role: 'admin',
        status: 'active',
        avatar_url: admin.avatar_url
      }
    });
  } catch (err) {
    next(err);
  }
});

// 4. STANDARD MEMBER / TRAINER LOGIN
// 3. LOGIN USER
router.post('/login', async (req, res, next) => {
  const { username, password } = req.body; // username can be email or phone

  if (!username || !password) {
    return res.status(400).json({
      success: false,
      message: 'Email/Phone and Password are required.'
    });
  }

  try {
    // Find user by email or phone
    const users = await dbQuery(`
      SELECT * FROM users 
      WHERE LOWER(email) = ? OR phone = ?
    `, [String(username).trim().toLowerCase(), String(username).trim()]);

    const user = users[0];

    if (user?.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Please use the dedicated Administrator Login page.'
      });
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials. User not found.'
      });
    }

    // Verify Password
    const passwordMatch = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials. Password incorrect.'
      });
    }

    // Check account status
    if (user.status === 'pending_otp') {
      if (!validEmail(user.email)) {
        return res.status(403).json({ success: false, message: 'This pending account has no email. Contact gym administration to update your email.' });
      }
      const config = otpConfig();
      const delivery = await issueEmailOtp(user, config);
      return res.status(403).json({ success: false, ...activationResponse(user, config, delivery) });
    }

    if (user.status === 'suspended') {
      return res.status(403).json({
        success: false,
        message: 'Your account is suspended. Please contact gym administration.'
      });
    }

    // Issue JWT
    const tokenSecret = process.env.JWT_SECRET || 'pulse_gym_ultra_secure_secret_2026';
    const token = jwt.sign(
      { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role },
      tokenSecret,
      { expiresIn: '7d' }
    );

    res.json({
      success: true,
      message: 'Login successful!',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status,
        avatar_url: user.avatar_url
      }
    });
  } catch (err) {
    next(err);
  }
});

// 4. GET CURRENT LOGGED IN USER PROFILE
router.get('/me', authenticateToken, async (req, res, next) => {
  try {
    const userRows = await dbQuery('SELECT id, name, email, phone, role, status, avatar_url FROM users WHERE id = ?', [req.user.id]);
    const user = userRows[0];

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User profile not found.'
      });
    }

    // Fetch active membership details if role is 'member'
    let membership = null;
    if (user.role === 'member') {
      const activeMemberships = await dbQuery(`
        SELECT m.*, p.name as plan_name, p.price as plan_price, p.duration_months
        FROM memberships m
        JOIN membership_plans p ON m.plan_id = p.id
        WHERE m.user_id = ?
        ORDER BY m.end_date DESC LIMIT 1
      `, [user.id]);
      
      if (activeMemberships.length > 0) {
        membership = activeMemberships[0];
      }
    }

    res.json({
      success: true,
      user,
      membership
    });
  } catch (err) {
    next(err);
  }
});

// 5. RESEND EMAIL OTP (requires the activation ticket).
router.post('/resend-otp', async (req, res, next) => {
  try {
    const config = otpConfig();
    const user = await pendingUserFromTicket(req.body?.verificationTicket, config);
    if (!user) return res.status(400).json({ success: false, message: 'Verification session expired. Sign in again to continue.' });
    const delivery = await issueEmailOtp(user, config);
    if (delivery.limited) {
      res.set('Retry-After', String(delivery.retryAfter));
      return res.status(429).json({ success: false, deliverySent: delivery.sent, retryAfter: delivery.retryAfter, message: delivery.message });
    }
    res.status(delivery.sent ? 200 : 503).json({
      success: delivery.sent, deliverySent: delivery.sent, retryAfter: delivery.retryAfter, message: delivery.message
    });
  } catch (error) { next(error); }
});

// 6. UPDATE CURRENT USER PROFILE
router.put('/profile', authenticateToken, async (req, res, next) => {
  const { name, email, phone, avatar_url } = req.body;

  if (req.user.role === 'admin') {
    return res.status(403).json({
      success: false,
      message: 'The fixed administrator profile cannot be changed.'
    });
  }
  if (!name || (!email && !phone)) {
    return res.status(400).json({ success: false, message: 'Name and at least one contact method are required.' });
  }
  try {
    const duplicate = await dbQuery(`
      SELECT id FROM users WHERE id <> ? AND ((email IS NOT NULL AND email = ?) OR (phone IS NOT NULL AND phone = ?))
    `, [req.user.id, email || null, phone || null]);
    if (duplicate.length) return res.status(409).json({ success: false, message: 'Email or phone number is already used by another account.' });

    await dbQuery('UPDATE users SET name = ?, email = ?, phone = ?, avatar_url = ? WHERE id = ?', [name.trim(), email || null, phone || null, avatar_url || null, req.user.id]);
    const rows = await dbQuery('SELECT id, name, email, phone, role, status, avatar_url FROM users WHERE id = ?', [req.user.id]);
    res.json({ success: true, message: 'Profile updated successfully!', user: rows[0] });
  } catch (err) { next(err); }
});

// 7. CHANGE CURRENT USER PASSWORD
router.put('/change-password', authenticateToken, async (req, res, next) => {
  const { currentPassword, newPassword } = req.body;

  if (req.user.role === 'admin') {
    return res.status(403).json({
      success: false,
      message: 'The fixed administrator password cannot be changed.'
    });
  }
  const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8}$/;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ success: false, message: 'Current password and new password are required.' });
  }
  if (!passwordRegex.test(newPassword)) {
    return res.status(400).json({
      success: false,
      message: 'New password must be exactly 8 characters and include uppercase, lowercase, number and special character.'
    });
  }
  try {
    const rows = await dbQuery('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
    if (!rows[0] || !(await bcrypt.compare(currentPassword, rows[0].password_hash))) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    }
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await dbQuery('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, req.user.id]);
    res.json({ success: true, message: 'Password changed successfully!' });
  } catch (err) { next(err); }
});

export default router;
