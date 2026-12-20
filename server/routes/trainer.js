import express from 'express';
import { dbQuery } from '../config/database.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

// Apply Trainer restriction to all routes in this router
router.use(authenticateToken);
router.use(requireRole(['trainer', 'admin']));

// 1. GET ALL MEMBERS FOR WORKOUT ASSIGNMENT
router.get('/members', async (req, res, next) => {
  try {
    // List all users who are members
    const members = await dbQuery(`
      SELECT id, name, email, phone, avatar_url, status, created_at
      FROM users
      WHERE role = 'member'
      ORDER BY name ASC
    `);

    // Enrich each member with their assigned workout plan (if any) and last active check-in
    const enriched = [];
    for (const m of members) {
      const plans = await dbQuery(`
        SELECT id, name, description, created_at 
        FROM workout_plans 
        WHERE member_id = ? 
        ORDER BY created_at DESC, id DESC LIMIT 1
      `, [m.id]);

      const lastCheckin = await dbQuery(`
        SELECT scan_time FROM attendance 
        WHERE member_id = ? AND direction = 'in'
        ORDER BY scan_time DESC LIMIT 1
      `, [m.id]);

      enriched.push({
        ...m,
        workoutPlan: plans[0] || null,
        lastCheckin: lastCheckin[0]?.scan_time || null
      });
    }

    res.json({ success: true, members: enriched });
  } catch (err) {
    next(err);
  }
});

// 2. CREATE OR UPDATE WORKOUT PLAN (WITH EXERCISES)
router.post('/plans', async (req, res, next) => {
  const { planId, memberId, name, description, exercises } = req.body;
  const trainerId = req.user.id;

  if (!memberId || typeof name !== 'string' || !name.trim() || name.trim().length > 100 ||
      !Array.isArray(exercises) || !exercises.length) {
    return res.status(400).json({
      success: false,
      message: 'Member ID, Plan Name, and exercises list are required.'
    });
  }

  const validExercises = exercises.every(ex => ex && typeof ex.exercise_name === 'string' &&
    ex.exercise_name.trim().length > 0 && ex.exercise_name.trim().length <= 100 &&
    Number.isInteger(Number(ex.sets)) && Number(ex.sets) > 0 &&
    Number.isInteger(Number(ex.reps)) && Number(ex.reps) > 0 &&
    Number.isFinite(Number(ex.weight_lbs || 0)) && Number(ex.weight_lbs || 0) >= 0);
  if (!validExercises) {
    return res.status(400).json({ success: false, message: 'Every exercise requires a name, positive sets and reps, and a non-negative weight.' });
  }

  try {
    const member = await dbQuery('SELECT id FROM users WHERE id = ? AND role = ?', [memberId, 'member']);
    if (!member.length) return res.status(404).json({ success: false, message: 'Member not found.' });
    let activePlanId = planId;

    if (planId) {
      const ownedPlan = await dbQuery('SELECT id FROM workout_plans WHERE id = ? AND trainer_id = ? AND member_id = ?', [planId, trainerId, memberId]);
      if (!ownedPlan.length) return res.status(404).json({ success: false, message: 'Workout plan not found for this trainer and member.' });
      // 1. Update existing Plan details
      await dbQuery(`
        UPDATE workout_plans SET name = ?, description = ? 
        WHERE id = ? AND trainer_id = ?
      `, [name, description || null, planId, trainerId]);
      
      // 2. Wipe old exercises
      await dbQuery('DELETE FROM exercises WHERE plan_id = ?', [planId]);
    } else {
      // Create new Plan
      const insPlan = await dbQuery(`
        INSERT INTO workout_plans (trainer_id, member_id, name, description)
        VALUES (?, ?, ?, ?)
      `, [trainerId, memberId, name, description || null]);
      activePlanId = insPlan.insertId;
    }

    // 3. Insert fresh exercise list
    for (const ex of exercises) {
      const { exercise_name, sets, reps, weight_lbs, day_of_week, notes } = ex;
      await dbQuery(`
        INSERT INTO exercises (plan_id, exercise_name, sets, reps, weight_lbs, day_of_week, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [activePlanId, exercise_name.trim(), Number(sets), Number(reps), Number(weight_lbs || 0), day_of_week || 'General', notes || null]);
    }

    // 4. Send workout assignment alert to Member
    const trainerName = req.user.name;
    await dbQuery(`
      INSERT INTO notifications (user_id, title, message, type)
      VALUES (?, 'Workout Plan Assigned', ?, 'workout')
    `, [memberId, `Trainer ${trainerName} has assigned/updated your workout plan: '${name}'.`]);

    res.json({
      success: true,
      message: planId ? 'Workout plan updated successfully!' : 'Workout plan created and assigned successfully!',
      planId: activePlanId
    });
  } catch (err) {
    next(err);
  }
});

// 3. FETCH DETAILED MEMBER METRICS (PROGRESS RADAR FOR TRAINERS)
router.get('/members/:memberId/progress', async (req, res, next) => {
  const { memberId } = req.params;

  try {
    // 1. Retrieve member details
    const memberRows = await dbQuery('SELECT id, name, email, phone, avatar_url FROM users WHERE id = ? AND role = ?', [memberId, 'member']);
    const member = memberRows[0];
    if (!member) {
      return res.status(404).json({ success: false, message: 'Member not found.' });
    }

    // 2. Fetch weight log history (last 30 logs)
    const weightLogs = await dbQuery(`
      SELECT weight, date_logged FROM weight_logs 
      WHERE member_id = ? 
      ORDER BY date_logged DESC, id DESC LIMIT 30
    `, [memberId]);

    // 3. Fetch calorie log history (last 30 logs)
    const calorieLogs = await dbQuery(`
      SELECT calories_consumed, calories_burned, date_logged FROM calorie_logs 
      WHERE member_id = ? 
      ORDER BY date_logged DESC, id DESC LIMIT 30
    `, [memberId]);

    // 4. Fetch fitness goals
    const goals = await dbQuery(`
      SELECT * FROM fitness_goals 
      WHERE member_id = ? 
      ORDER BY start_date DESC
    `, [memberId]);

    // 5. Fetch workout logs (recent 30 logs)
    const workoutLogs = await dbQuery(`
      SELECT * FROM workout_logs 
      WHERE member_id = ? 
      ORDER BY date_logged DESC, id DESC LIMIT 30
    `, [memberId]);

    // 6. Fetch active plan
    const plans = await dbQuery(`
      SELECT id, name, description FROM workout_plans 
      WHERE member_id = ? 
      ORDER BY created_at DESC, id DESC LIMIT 1
    `, [memberId]);
    
    let exercises = [];
    if (plans.length > 0) {
      exercises = await dbQuery('SELECT * FROM exercises WHERE plan_id = ? ORDER BY id ASC', [plans[0].id]);
    }

    res.json({
      success: true,
      member,
      weightLogs: weightLogs.reverse(),
      calorieLogs: calorieLogs.reverse(),
      goals,
      workoutLogs,
      activePlan: plans[0] ? { ...plans[0], exercises } : null
    });
  } catch (err) {
    next(err);
  }
});

// 4. DELETE A WORKOUT PLAN
router.delete('/plans/:planId', async (req, res, next) => {
  const { planId } = req.params;
  try {
    await dbQuery('DELETE FROM exercises WHERE plan_id = ?', [planId]);
    await dbQuery('DELETE FROM workout_plans WHERE id = ?', [planId]);
    res.json({ success: true, message: 'Workout plan deleted successfully!' });
  } catch (err) {
    next(err);
  }
});

export default router;
