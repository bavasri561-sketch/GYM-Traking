import express from 'express';
import { dbQuery } from '../config/database.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { memberAppointmentDetails } from '../services/appointments.js';

const router = express.Router();

// Apply auth to all routes
router.use(authenticateToken);

// Read-only member appointment directory. The member ID is never accepted
// from the request query or body; it is taken from the authenticated token.
router.get('/appointments', requireRole(['member']), async (req, res, next) => {
  try {
    const rows = await dbQuery(`
      SELECT a.id, a.trainer_id, u.name AS trainer_name, a.appointment_date,
             a.appointment_time, a.duration_minutes, a.purpose, a.status
        FROM appointments a
        LEFT JOIN users u ON u.id = a.trainer_id AND u.role = 'trainer'
       WHERE a.member_id = ?
       ORDER BY a.appointment_date DESC, a.appointment_time DESC, a.id DESC
    `, [req.user.id]);
    res.set('Cache-Control', 'no-store');
    res.json({ success: true, appointments: rows.map(memberAppointmentDetails) });
  } catch (error) {
    next(error);
  }
});

// 1. GET ASSIGNED WORKOUT PLAN AND EXERCISES
router.get('/workout-plan', async (req, res, next) => {
  try {
    const plans = await dbQuery(`
      SELECT wp.*, u.name as trainer_name
      FROM workout_plans wp
      JOIN users u ON wp.trainer_id = u.id
      WHERE wp.member_id = ?
      ORDER BY wp.created_at DESC, wp.id DESC LIMIT 1
    `, [req.user.id]);

    if (plans.length === 0) {
      return res.json({ success: true, plan: null, exercises: [] });
    }

    const plan = plans[0];
    const exercises = await dbQuery(`
      SELECT * FROM exercises 
      WHERE plan_id = ? 
      ORDER BY id ASC
    `, [plan.id]);

    res.json({ success: true, plan, exercises });
  } catch (err) {
    next(err);
  }
});

// 2. LOG A COMPLETED WORKOUT EXERCISE
router.post('/workout-log', async (req, res, next) => {
  const { exercise_name, sets_completed, reps_completed, weight_lifted } = req.body;
  const memberId = req.user.id;

  if (!exercise_name || !sets_completed || !reps_completed) {
    return res.status(400).json({
      success: false,
      message: 'Exercise Name, Completed Sets, and Reps are required.'
    });
  }

  try {
    const today = new Date().toISOString().split('T')[0];

    await dbQuery(`
      INSERT INTO workout_logs (member_id, exercise_name, sets_completed, reps_completed, weight_lifted, date_logged)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [memberId, exercise_name, sets_completed, reps_completed, weight_lifted || 0, today]);

    // Send a subtle achievements notification if they logged their first workout of the day
    const workoutsToday = await dbQuery(`
      SELECT COUNT(*) as count FROM workout_logs 
      WHERE member_id = ? AND date_logged = ?
    `, [memberId, today]);

    if (workoutsToday[0]?.count === 1) {
      await dbQuery(`
        INSERT INTO notifications (user_id, title, message, type)
        VALUES (?, '💪 Workout Started Today!', 'Nice! You have initiated your exercise tracking for today. Keep up the high energy!', 'workout')
      `, [memberId]);
    }

    res.json({
      success: true,
      message: 'Exercise set successfully logged!'
    });
  } catch (err) {
    next(err);
  }
});

// 3. GET MEMBER FITNESS METRICS (WEIGHT, CALORIES, WORKOUT HISTORIES)
router.get('/metrics', async (req, res, next) => {
  const memberId = req.user.id;

  try {
    const weightLogs = await dbQuery('SELECT id, weight, date_logged FROM weight_logs WHERE member_id = ? ORDER BY date_logged ASC', [memberId]);
    const calorieLogs = await dbQuery('SELECT id, calories_consumed, calories_burned, date_logged FROM calorie_logs WHERE member_id = ? ORDER BY date_logged ASC', [memberId]);
    const workoutLogs = await dbQuery('SELECT id, exercise_name, sets_completed, reps_completed, weight_lifted, date_logged FROM workout_logs WHERE member_id = ? ORDER BY date_logged DESC LIMIT 50', [memberId]);
    const goals = await dbQuery('SELECT id, type, target_value, current_value, start_date, target_date, status FROM fitness_goals WHERE member_id = ? ORDER BY start_date DESC', [memberId]);

    res.json({
      success: true,
      weightLogs,
      calorieLogs,
      workoutLogs,
      goals
    });
  } catch (err) {
    next(err);
  }
});

// 4. LOG WEIGHT (WITH AUTO GOAL CHECKING & ACHIEVEMENT ALERTS)
router.post('/weight-log', async (req, res, next) => {
  const { weight } = req.body;
  const memberId = req.user.id;

  if (!weight) {
    return res.status(400).json({ success: false, message: 'Weight value is required.' });
  }

  try {
    const today = new Date().toISOString().split('T')[0];

    // Check if weight log for today exists
    const existing = await dbQuery('SELECT id FROM weight_logs WHERE member_id = ? AND date_logged = ?', [memberId, today]);
    
    if (existing.length > 0) {
      await dbQuery('UPDATE weight_logs SET weight = ? WHERE id = ?', [weight, existing[0].id]);
    } else {
      await dbQuery('INSERT INTO weight_logs (member_id, weight, date_logged) VALUES (?, ?, ?)', [memberId, weight, today]);
    }

    // Update active weight goals
    const activeGoals = await dbQuery(`
      SELECT * FROM fitness_goals 
      WHERE member_id = ? AND type = 'weight' AND status = 'active'
    `, [memberId]);

    for (const goal of activeGoals) {
      const target = parseFloat(goal.target_value);
      const start = parseFloat(goal.current_value); // using current_value as proxy or comparing start
      const current = parseFloat(weight);

      await dbQuery('UPDATE fitness_goals SET current_value = ? WHERE id = ?', [current, goal.id]);

      // Check if goal reached!
      // If we are losing weight, we want weight <= target.
      // If we are gaining weight, we want weight >= target.
      const isWeightLoss = target < start;
      const reached = isWeightLoss ? current <= target : current >= target;

      if (reached) {
        await dbQuery("UPDATE fitness_goals SET status = 'achieved' WHERE id = ?", [goal.id]);
        
        // Trigger achievement notification
        await dbQuery(`
          INSERT INTO notifications (user_id, title, message, type)
          VALUES (?, '🏆 Fitness Goal Achieved!', ?, 'achievement')
        `, [memberId, `Incredible effort! You reached your target body weight of ${target} lbs. Keep glowing!`]);

        console.log(`\n🏆 [ACHIEVEMENT ALERT] User ${req.user.name} unlocked: Weight Goal Reached (${target} lbs)!\n`);
      }
    }

    res.json({
      success: true,
      message: 'Body weight successfully recorded!'
    });
  } catch (err) {
    next(err);
  }
});

// 5. LOG CALORIE DIET/EXPENDITURE
router.post('/calorie-log', async (req, res, next) => {
  const { caloriesConsumed, caloriesBurned } = req.body;
  const memberId = req.user.id;

  if (caloriesConsumed === undefined && caloriesBurned === undefined) {
    return res.status(400).json({ success: false, message: 'Please specify calories consumed or burned.' });
  }

  try {
    const today = new Date().toISOString().split('T')[0];
    const existing = await dbQuery('SELECT id, calories_consumed, calories_burned FROM calorie_logs WHERE member_id = ? AND date_logged = ?', [memberId, today]);

    if (existing.length > 0) {
      const updatedConsumed = caloriesConsumed !== undefined ? caloriesConsumed : existing[0].calories_consumed;
      const updatedBurned = caloriesBurned !== undefined ? caloriesBurned : existing[0].calories_burned;

      await dbQuery(`
        UPDATE calorie_logs 
        SET calories_consumed = ?, calories_burned = ? 
        WHERE id = ?
      `, [updatedConsumed, updatedBurned, existing[0].id]);
    } else {
      await dbQuery(`
        INSERT INTO calorie_logs (member_id, calories_consumed, calories_burned, date_logged) 
        VALUES (?, ?, ?, ?)
      `, [memberId, caloriesConsumed || 0, caloriesBurned || 0, today]);
    }

    // Trigger notification if calories burned goal completed
    if (caloriesBurned > 0) {
      const activeBurnGoals = await dbQuery(`
        SELECT * FROM fitness_goals 
        WHERE member_id = ? AND type = 'calories_burned' AND status = 'active'
      `, [memberId]);

      for (const goal of activeBurnGoals) {
        const target = parseFloat(goal.target_value);
        const current = parseFloat(caloriesBurned);

        if (current >= target) {
          await dbQuery("UPDATE fitness_goals SET status = 'achieved' WHERE id = ?", [goal.id]);
          await dbQuery(`
            INSERT INTO notifications (user_id, title, message, type)
            VALUES (?, '🏆 Workout Burn Goal Reached!', ?, 'achievement')
          `, [memberId, `Outstanding sweat! You burned ${caloriesBurned} kcal today, surpassing your target goal of ${target} kcal.`]);
        }
      }
    }

    res.json({
      success: true,
      message: 'Calorie details successfully updated!'
    });
  } catch (err) {
    next(err);
  }
});

// 6. CREATE A FITNESS GOAL
router.post('/goals', async (req, res, next) => {
  const { type, targetValue, targetDate } = req.body;
  const memberId = req.user.id;

  if (!type || !targetValue || !targetDate) {
    return res.status(400).json({ success: false, message: 'Goal Type, Target Value, and Target Date are required.' });
  }

  try {
    const today = new Date().toISOString().split('T')[0];

    // Determine initial/current value
    let currentValue = 0;
    if (type === 'weight') {
      const lastWeights = await dbQuery('SELECT weight FROM weight_logs WHERE member_id = ? ORDER BY date_logged DESC LIMIT 1', [memberId]);
      currentValue = lastWeights[0]?.weight || 150; // fallback if no logs
    }

    await dbQuery(`
      INSERT INTO fitness_goals (member_id, type, target_value, current_value, start_date, target_date, status)
      VALUES (?, ?, ?, ?, ?, ?, 'active')
    `, [memberId, type, targetValue, currentValue, today, targetDate]);

    res.json({
      success: true,
      message: 'New fitness goal established successfully!'
    });
  } catch (err) {
    next(err);
  }
});

// 7. TERMINATE FITNESS GOAL
router.delete('/goals/:goalId', async (req, res, next) => {
  const { goalId } = req.params;
  try {
    await dbQuery('DELETE FROM fitness_goals WHERE id = ? AND member_id = ?', [goalId, req.user.id]);
    res.json({ success: true, message: 'Goal removed successfully.' });
  } catch (err) {
    next(err);
  }
});

export default router;
