import express from 'express';
import { dbQuery } from '../config/database.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

// 1. GET ALL MEMBERSHIP PLANS
router.get('/plans', async (req, res, next) => {
  try {
    const plans = await dbQuery('SELECT * FROM membership_plans');
    // Parse serialised JSON features
    const parsedPlans = plans.map(p => {
      try {
        return { ...p, features: JSON.parse(p.features) };
      } catch (err) {
        return { ...p, features: [] };
      }
    });
    res.json({ success: true, plans: parsedPlans });
  } catch (err) {
    next(err);
  }
});

// 2. GET CURRENT MEMBER'S PAYMENT HISTORY
router.get('/history', authenticateToken, async (req, res, next) => {
  try {
    const payments = await dbQuery(`
      SELECT p.*, plan.name as plan_name
      FROM payments p
      JOIN memberships m ON p.membership_id = m.id
      JOIN membership_plans plan ON m.plan_id = plan.id
      WHERE p.user_id = ?
      ORDER BY p.created_at DESC
    `, [req.user.id]);

    res.json({ success: true, payments });
  } catch (err) {
    next(err);
  }
});

// 3. PURCHASE OR RENEW A MEMBERSHIP PLAN
router.post('/purchase', authenticateToken, async (req, res, next) => {
  const { planId, paymentMethod, cardDetails } = req.body;
  const userId = req.user.id;

  if (!planId || !paymentMethod) {
    return res.status(400).json({
      success: false,
      message: 'Plan ID and Payment Method are required.'
    });
  }

  try {
    // 1. Fetch Plan details
    const plans = await dbQuery('SELECT * FROM membership_plans WHERE id = ?', [planId]);
    const plan = plans[0];
    if (!plan) {
      return res.status(404).json({ success: false, message: 'Membership plan not found.' });
    }

    // 2. Determine start/end date
    const today = new Date();
    let startDate = new Date();

    // Check if user has an existing active membership
    const existing = await dbQuery(`
      SELECT * FROM memberships 
      WHERE user_id = ? AND status = 'active' AND end_date >= ?
      ORDER BY end_date DESC LIMIT 1
    `, [userId, today.toISOString().split('T')[0]]);

    if (existing.length > 0) {
      // Extend the end date of current membership
      startDate = new Date(existing[0].end_date);
      startDate.setDate(startDate.getDate() + 1);
    }

    const endDate = new Date(startDate);
    endDate.setMonth(endDate.getMonth() + plan.duration_months);

    const startDateStr = startDate.toISOString().split('T')[0];
    const endDateStr = endDate.toISOString().split('T')[0];

    // 3. Insert or Update membership
    let membershipId;
    if (existing.length > 0) {
      // Update existing membership end date or insert a secondary overlapping one. 
      // Inserting is safer for payment audit trails.
      const insMem = await dbQuery(`
        INSERT INTO memberships (user_id, plan_id, start_date, end_date, status)
        VALUES (?, ?, ?, ?, 'active')
      `, [userId, planId, startDateStr, endDateStr]);
      membershipId = insMem.insertId;
    } else {
      const insMem = await dbQuery(`
        INSERT INTO memberships (user_id, plan_id, start_date, end_date, status)
        VALUES (?, ?, ?, ?, 'active')
      `, [userId, planId, startDateStr, endDateStr]);
      membershipId = insMem.insertId;
    }

    // 4. Record payment (Successful mock transaction)
    const transactionId = `TXN_PULSE_${Math.floor(10000000 + Math.random() * 90000000)}`;
    const amount = plan.price;
    const insPay = await dbQuery(`
      INSERT INTO payments (user_id, membership_id, amount, payment_method, status, transaction_id)
      VALUES (?, ?, ?, ?, 'success', ?)
    `, [userId, membershipId, amount, paymentMethod, transactionId]);

    // 5. Send automated receipt and activation notice
    const userRows = await dbQuery('SELECT email, phone, name FROM users WHERE id = ?', [userId]);
    const user = userRows[0];
    const destination = user.email || user.phone;

    const receiptMessage = `Hi ${user.name}, your payment of LKR ${Number(amount).toLocaleString('en-LK')} for '${plan.name}' plan is successful! Transaction ID: ${transactionId}. Active: ${startDateStr} to ${endDateStr}. Thank you for choosing Pulse Gym!`;

    await dbQuery(`
      INSERT INTO notifications (user_id, title, message, type)
      VALUES (?, 'Payment Successful & Receipt', ?, 'general')
    `, [userId, receiptMessage]);

    // STYLIZED MOCK GATEWAY DISPATCH (SMS/EMAIL Receipt)
    console.log('\n======================================================');
    console.log('💳 [ONLINE PAYMENT GATEWAY INTEGRATOR]');
    console.log(`➡️  Status:   SUCCESS`);
    console.log(`➡️  Plan:     ${plan.name} (LKR ${Number(plan.price).toLocaleString('en-LK')})`);
    console.log(`➡️  Txn ID:   ${transactionId}`);
    console.log(`➡️  Notify:   Sent receipt to ${destination}`);
    console.log('======================================================\n');

    res.json({
      success: true,
      message: 'Membership plan purchased and activated successfully!',
      transactionId,
      amount,
      startDate: startDateStr,
      endDate: endDateStr
    });
  } catch (err) {
    next(err);
  }
});

// 4. TOGGLE AUTO-RENEW STATUS
router.post('/auto-renew/toggle', authenticateToken, async (req, res, next) => {
  const { membershipId } = req.body;
  if (!membershipId) {
    return res.status(400).json({ success: false, message: 'Membership ID is required.' });
  }

  try {
    const memberships = await dbQuery('SELECT auto_renew FROM memberships WHERE id = ? AND user_id = ?', [membershipId, req.user.id]);
    if (memberships.length === 0) {
      return res.status(404).json({ success: false, message: 'Membership record not found.' });
    }

    const nextState = memberships[0].auto_renew ? 0 : 1;
    await dbQuery('UPDATE memberships SET auto_renew = ? WHERE id = ?', [nextState, membershipId]);

    res.json({
      success: true,
      message: `Auto-renewal has been ${nextState ? 'enabled' : 'disabled'} successfully.`,
      autoRenew: !!nextState
    });
  } catch (err) {
    next(err);
  }
});

// ==========================================
// ADMIN PORTAL ROUTES
// ==========================================

// 5. GET ADMIN FINANCIAL & ANALYTICS OVERVIEW
router.get('/admin/dashboard-stats', authenticateToken, requireRole(['admin']), async (req, res, next) => {
  try {
    // Total users count
    const usersCount = await dbQuery("SELECT COUNT(*) as count FROM users WHERE role = 'member'");
    // Active Members (has active membership records today)
    const today = new Date().toISOString().split('T')[0];
    const activeMembersCount = await dbQuery(`
      SELECT COUNT(DISTINCT user_id) as count FROM memberships 
      WHERE status = 'active' AND end_date >= ?
    `, [today]);

    // Total Trainers count
    const trainersCount = await dbQuery("SELECT COUNT(*) as count FROM users WHERE role = 'trainer'");
    
    // Revenue aggregator
    const totalRevenue = await dbQuery("SELECT SUM(amount) as total FROM payments WHERE status = 'success'");

    // Recent payments (limit 5)
    const recentPayments = await dbQuery(`
      SELECT p.*, u.name as user_name, u.email as user_email
      FROM payments p
      JOIN users u ON p.user_id = u.id
      ORDER BY p.created_at DESC LIMIT 5
    `);

    // Total Checkins Today
    const todayStart = today + ' 00:00:00';
    const checkinsToday = await dbQuery(`
      SELECT COUNT(*) as count FROM attendance 
      WHERE scan_time >= ? AND direction = 'in'
    `, [todayStart]);

    res.json({
      success: true,
      stats: {
        totalMembers: usersCount[0]?.count || 0,
        activeMembers: activeMembersCount[0]?.count || 0,
        totalTrainers: trainersCount[0]?.count || 0,
        totalRevenue: totalRevenue[0]?.total || 0,
        checkinsToday: checkinsToday[0]?.count || 0
      },
      recentPayments
    });
  } catch (err) {
    next(err);
  }
});

// 6. LIST ALL SYSTEM USERS (ADMIN ACCESS)
router.get('/admin/users', authenticateToken, requireRole(['admin']), async (req, res, next) => {
  try {
    const users = await dbQuery(`
      SELECT id, name, email, phone, role, status, avatar_url, created_at
      FROM users
      ORDER BY created_at DESC
    `);
    
    // Enrich member rows with active plans
    const enrichedUsers = [];
    for (const u of users) {
      if (u.role === 'member') {
        const mems = await dbQuery(`
          SELECT m.*, p.name as plan_name
          FROM memberships m
          JOIN membership_plans p ON m.plan_id = p.id
          WHERE m.user_id = ?
          ORDER BY m.end_date DESC LIMIT 1
        `, [u.id]);
        enrichedUsers.push({ ...u, membership: mems[0] || null });
      } else {
        enrichedUsers.push({ ...u, membership: null });
      }
    }

    res.json({ success: true, users: enrichedUsers });
  } catch (err) {
    next(err);
  }
});

// 7. EDIT MEMBER STATUS (ADMIN ACCESS)
router.put('/admin/users/:id/status', authenticateToken, requireRole(['admin']), async (req, res, next) => {
  const { id } = req.params;
  const { status } = req.body; // 'active', 'suspended', 'pending_otp'

  if (!status) {
    return res.status(400).json({ success: false, message: 'Status is required.' });
  }

  try {
    const existing = await dbQuery('SELECT id, name FROM users WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    await dbQuery('UPDATE users SET status = ? WHERE id = ?', [status, id]);

    // Send dynamic notification to the modified user
    await dbQuery(`
      INSERT INTO notifications (user_id, title, message, type)
      VALUES (?, 'Account Status Updated', ?, 'general')
    `, [id, `Your Pulse Gym account status has been updated to: ${status.toUpperCase()}.`]);

    res.json({
      success: true,
      message: `Account status for ${existing[0].name} updated to ${status}.`
    });
  } catch (err) {
    next(err);
  }
});

// 8. ADD/EDIT PLANS (ADMIN ACCESS)
router.post('/admin/plans', authenticateToken, requireRole(['admin']), async (req, res, next) => {
  const { id, name, description, durationMonths, price, features } = req.body;

  if (!name || !durationMonths || !price) {
    return res.status(400).json({ success: false, message: 'Plan Name, Duration and Price are required.' });
  }

  const featuresStr = JSON.stringify(features || []);

  try {
    if (id) {
      // Edit mode
      await dbQuery(`
        UPDATE membership_plans 
        SET name = ?, description = ?, duration_months = ?, price = ?, features = ?
        WHERE id = ?
      `, [name, description || null, durationMonths, price, featuresStr, id]);

      res.json({ success: true, message: `Membership plan '${name}' updated successfully!` });
    } else {
      // Add mode
      await dbQuery(`
        INSERT INTO membership_plans (name, description, duration_months, price, features)
        VALUES (?, ?, ?, ?, ?)
      `, [name, description || null, durationMonths, price, featuresStr]);

      res.json({ success: true, message: `Membership plan '${name}' created successfully!` });
    }
  } catch (err) {
    next(err);
  }
});

export default router;
