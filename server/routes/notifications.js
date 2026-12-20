import express from 'express';
import { dbQuery } from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticateToken);

// 1. GET ALL NOTIFICATIONS
router.get('/', async (req, res, next) => {
  try {
    const list = await dbQuery(`
      SELECT * FROM notifications 
      WHERE user_id = ? 
      ORDER BY created_at DESC LIMIT 50
    `, [req.user.id]);

    res.json({ success: true, notifications: list });
  } catch (err) {
    next(err);
  }
});

// 2. GET UNREAD NOTIFICATIONS COUNT
router.get('/unread-count', async (req, res, next) => {
  try {
    const countRes = await dbQuery(`
      SELECT COUNT(*) as count FROM notifications 
      WHERE user_id = ? AND is_read = 0
    `, [req.user.id]);

    res.json({ success: true, count: countRes[0]?.count || 0 });
  } catch (err) {
    next(err);
  }
});

// 3. MARK SINGLE NOTIFICATION AS READ
router.put('/:id/read', async (req, res, next) => {
  const { id } = req.params;
  try {
    await dbQuery('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [id, req.user.id]);
    res.json({ success: true, message: 'Notification marked as read.' });
  } catch (err) {
    next(err);
  }
});

// 4. MARK ALL AS READ
router.put('/read-all', async (req, res, next) => {
  try {
    await dbQuery('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.user.id]);
    res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) {
    next(err);
  }
});

export default router;
