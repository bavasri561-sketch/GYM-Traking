import express from 'express';
import { dbQuery } from '../config/database.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

// 1. GET MEMBER'S QR CODE CARD METADATA
router.get('/qr-details', authenticateToken, async (req, res, next) => {
  try {
    const userId = req.user.id;
    
    // Check if they have an active membership
    const today = new Date().toISOString().split('T')[0];
    const active = await dbQuery(`
      SELECT m.*, p.name as plan_name 
      FROM memberships m
      JOIN membership_plans p ON m.plan_id = p.id
      WHERE m.user_id = ? AND m.status = 'active' AND m.end_date >= ?
    `, [userId, today]);

    res.json({
      success: true,
      qrSignature: `PULSE_MEMBER_${userId}`,
      activeMembership: active.length > 0 ? active[0] : null
    });
  } catch (err) {
    next(err);
  }
});

// 2. ADMIN ATTENDANCE SCANNER TERMINAL (PROCESSES QR SCANS)
router.post('/scan', authenticateToken, requireRole(['admin', 'trainer']), async (req, res, next) => {
  const { qrCode } = req.body;

  if (!qrCode || !qrCode.startsWith('PULSE_MEMBER_')) {
    return res.status(400).json({
      success: false,
      message: 'Invalid scan signature. Please scan a valid gym membership card.'
    });
  }

  const userId = parseInt(qrCode.replace('PULSE_MEMBER_', ''), 10);
  if (isNaN(userId)) {
    return res.status(400).json({ success: false, message: 'Malformatted card ID.' });
  }

  try {
    // 1. Validate User
    const userRows = await dbQuery('SELECT id, name, email, phone, status, role FROM users WHERE id = ?', [userId]);
    const user = userRows[0];

    if (!user) {
      return res.status(404).json({ success: false, message: 'Member profile not found in system.' });
    }

    if (user.status !== 'active') {
      return res.status(403).json({ success: false, message: `Access denied. Member status is currently: ${user.status.toUpperCase()}` });
    }

    // 2. Validate Membership Expiry
    const todayStr = new Date().toISOString().split('T')[0];
    const memberships = await dbQuery(`
      SELECT * FROM memberships 
      WHERE user_id = ? AND status = 'active' AND end_date >= ?
      ORDER BY end_date DESC LIMIT 1
    `, [userId, todayStr]);

    if (memberships.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Access Denied. Member does not have an active membership plan (or plan has expired).'
      });
    }

    // 3. Determine Scan Direction (In vs Out)
    // Check user's last scan today
    const startOfToday = todayStr + ' 00:00:00';
    const lastScan = await dbQuery(`
      SELECT direction FROM attendance 
      WHERE member_id = ? AND scan_time >= ?
      ORDER BY scan_time DESC LIMIT 1
    `, [userId, startOfToday]);

    const direction = (lastScan.length === 0 || lastScan[0].direction === 'out') ? 'in' : 'out';

    // 4. Save scan record
    const scanTime = new Date().toISOString().replace('T', ' ').substring(0, 19);
    await dbQuery(`
      INSERT INTO attendance (member_id, scan_time, direction) VALUES (?, ?, ?)
    `, [userId, scanTime, direction]);

    // 5. Save notification for User
    const scanMessage = `Check-${direction === 'in' ? 'in' : 'out'} recorded successfully at ${new Date().toLocaleTimeString()}!`;
    await dbQuery(`
      INSERT INTO notifications (user_id, title, message, type)
      VALUES (?, ?, ?, 'general')
    `, [userId, `Gym Gate: Check-${direction.toUpperCase()}`, scanMessage]);

    // STYLIZED MOCK GATE SCANNER (Terminal printout for testing audit)
    console.log('\n======================================================');
    console.log('🚧 [GYM CARD GATEWAY ATTENDANCE SCANNER]');
    console.log(`➡️  Gate Scan:  SUCCESS`);
    console.log(`➡️  Member:     ${user.name} (ID: ${userId})`);
    console.log(`➡️  Direction:  ${direction.toUpperCase()}`);
    console.log(`➡️  Timestamp:  ${new Date().toLocaleString()}`);
    console.log('======================================================\n');

    res.json({
      success: true,
      message: `Check-${direction} registered successfully for ${user.name}!`,
      direction,
      memberName: user.name,
      scanTime
    });
  } catch (err) {
    next(err);
  }
});

// 3. GET LOGGED USER'S ATTENDANCE LOGS
router.get('/my-history', authenticateToken, async (req, res, next) => {
  try {
    const logs = await dbQuery(`
      SELECT id, scan_time, direction 
      FROM attendance 
      WHERE member_id = ? 
      ORDER BY scan_time DESC
    `, [req.user.id]);

    res.json({ success: true, logs });
  } catch (err) {
    next(err);
  }
});

// 4. GET ALL ATTENDANCE LOGS (ADMIN PANEL)
router.get('/history', authenticateToken, requireRole(['admin', 'trainer']), async (req, res, next) => {
  try {
    const logs = await dbQuery(`
      SELECT a.*, u.name as member_name, u.email as member_email
      FROM attendance a
      JOIN users u ON a.member_id = u.id
      ORDER BY a.scan_time DESC LIMIT 100
    `);

    res.json({ success: true, logs });
  } catch (err) {
    next(err);
  }
});

export default router;
