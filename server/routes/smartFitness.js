import express from 'express';
import { dbQuery } from '../config/database.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();
router.use(authenticateToken);

const asNumber = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const goalSpecialties = {
  fat_loss: ['weight loss', 'fat loss', 'conditioning', 'hiit', 'cardio'],
  muscle_gain: ['hypertrophy', 'bodybuilding', 'muscle gain', 'strength'],
  strength: ['strength', 'powerlifting', 'functional training'],
  endurance: ['endurance', 'conditioning', 'cardio', 'hiit'],
  mobility: ['mobility', 'rehabilitation', 'functional training'],
  general_fitness: ['general fitness', 'functional training', 'conditioning']
};

router.get('/member/profile', requireRole(['member']), async (req, res, next) => {
  try {
    const rows = await dbQuery('SELECT * FROM member_fitness_profiles WHERE member_id = ?', [req.user.id]);
    res.json({
      success: true,
      profile: rows[0] || {
        member_id: req.user.id,
        primary_goal: 'general_fitness',
        fitness_level: 'beginner',
        preferred_days: 3,
        preferred_focus: 'Full body',
        experience_months: 0
      }
    });
  } catch (err) { next(err); }
});

router.put('/member/profile', requireRole(['member']), async (req, res, next) => {
  const { primary_goal, fitness_level, preferred_days, preferred_focus, experience_months } = req.body;
  try {
    const existing = await dbQuery('SELECT id FROM member_fitness_profiles WHERE member_id = ?', [req.user.id]);
    if (existing.length) {
      await dbQuery(`UPDATE member_fitness_profiles SET primary_goal=?, fitness_level=?, preferred_days=?, preferred_focus=?, experience_months=?, updated_at=CURRENT_TIMESTAMP WHERE member_id=?`,
        [primary_goal || 'general_fitness', fitness_level || 'beginner', Math.max(1, Math.min(7, asNumber(preferred_days, 3))), preferred_focus || null, Math.max(0, asNumber(experience_months, 0)), req.user.id]);
    } else {
      await dbQuery(`INSERT INTO member_fitness_profiles (member_id, primary_goal, fitness_level, preferred_days, preferred_focus, experience_months) VALUES (?, ?, ?, ?, ?, ?)`,
        [req.user.id, primary_goal || 'general_fitness', fitness_level || 'beginner', Math.max(1, Math.min(7, asNumber(preferred_days, 3))), preferred_focus || null, Math.max(0, asNumber(experience_months, 0))]);
    }
    res.json({ success: true, message: 'Fitness profile updated for smart recommendations.' });
  } catch (err) { next(err); }
});

router.get('/trainer-recommendations', requireRole(['member']), async (req, res, next) => {
  try {
    const profileRows = await dbQuery('SELECT * FROM member_fitness_profiles WHERE member_id = ?', [req.user.id]);
    const profile = profileRows[0] || { primary_goal: 'general_fitness', fitness_level: 'beginner', preferred_days: 3, preferred_focus: 'Full body', experience_months: 0 };
    const trainers = await dbQuery(`SELECT id, name, email, phone, avatar_url, status FROM users WHERE role='trainer' AND status='active' ORDER BY name ASC`);
    const wanted = goalSpecialties[profile.primary_goal] || goalSpecialties.general_fitness;
    const recommendations = [];

    for (const trainer of trainers) {
      const tpRows = await dbQuery('SELECT * FROM trainer_profiles WHERE trainer_id = ?', [trainer.id]);
      const workloadRows = await dbQuery('SELECT COUNT(DISTINCT member_id) as count FROM workout_plans WHERE trainer_id = ?', [trainer.id]);
      const tp = tpRows[0] || {
        specialties: JSON.stringify(['General Fitness', 'Strength', 'Weight Loss']),
        experience_years: 4,
        rating: 4.8,
        max_clients: 30,
        bio: 'Certified coach focused on safe, measurable and sustainable progress.'
      };
      let specialties;
      try { specialties = JSON.parse(tp.specialties || '[]'); } catch { specialties = String(tp.specialties || '').split(',').map(s => s.trim()).filter(Boolean); }
      const normalized = specialties.map(s => s.toLowerCase());
      const specialtyHits = wanted.filter(w => normalized.some(s => s.includes(w) || w.includes(s))).length;
      const workload = asNumber(workloadRows[0]?.count, 0);
      const capacity = Math.max(1, asNumber(tp.max_clients, 30));
      const availabilityScore = Math.max(0, 1 - workload / capacity);
      const specialtyScore = Math.min(1, specialtyHits / Math.max(1, Math.min(2, wanted.length)));
      const ratingScore = Math.min(1, asNumber(tp.rating, 4.8) / 5);
      const experienceScore = Math.min(1, asNumber(tp.experience_years, 4) / 10);
      const match = Math.round((specialtyScore * 0.48 + availabilityScore * 0.22 + ratingScore * 0.18 + experienceScore * 0.12) * 100);
      const reason = specialtyHits
        ? `Strong ${String(profile.primary_goal).replaceAll('_', ' ')} alignment with ${specialties.slice(0, 2).join(' & ')} coaching.`
        : `Balanced coaching profile with ${Math.round(availabilityScore * 100)}% current capacity availability.`;
      recommendations.push({
        ...trainer,
        specialties,
        experience_years: asNumber(tp.experience_years, 4),
        rating: asNumber(tp.rating, 4.8),
        workload,
        max_clients: capacity,
        bio: tp.bio,
        match_score: Math.max(55, match),
        match_reason: reason
      });
    }

    recommendations.sort((a, b) => b.match_score - a.match_score || b.rating - a.rating);
    res.json({ success: true, profile, recommendations, engine: 'Pulse Match AI v1 (goal + specialty + workload + experience)' });
  } catch (err) { next(err); }
});

router.post('/sessions/start', requireRole(['member']), async (req, res, next) => {
  try {
    const active = await dbQuery(`SELECT * FROM workout_sessions WHERE member_id=? AND status='active' ORDER BY started_at DESC LIMIT 1`, [req.user.id]);
    if (active.length) {
      const entries = await dbQuery('SELECT * FROM workout_session_entries WHERE session_id=? ORDER BY id ASC', [active[0].id]);
      return res.json({ success: true, session: active[0], entries, resumed: true });
    }
    const plans = await dbQuery(`SELECT id, name FROM workout_plans WHERE member_id=? ORDER BY created_at DESC, id DESC LIMIT 1`, [req.user.id]);
    if (!plans.length) return res.status(400).json({ success: false, message: 'No workout plan is assigned yet.' });
    const plan = plans[0];
    const exercises = await dbQuery('SELECT * FROM exercises WHERE plan_id=? ORDER BY id ASC', [plan.id]);
    if (!exercises.length) return res.status(400).json({ success: false, message: 'Your active plan has no exercises.' });
    const inserted = await dbQuery(`INSERT INTO workout_sessions (member_id, plan_id, status) VALUES (?, ?, 'active')`, [req.user.id, plan.id]);
    const sessionId = inserted.insertId;
    for (const ex of exercises) {
      await dbQuery(`INSERT INTO workout_session_entries (session_id, exercise_id, exercise_name, target_sets, target_reps, weight_lifted) VALUES (?, ?, ?, ?, ?, ?)`,
        [sessionId, ex.id, ex.exercise_name, ex.sets, ex.reps, ex.weight_lbs || 0]);
    }
    const session = (await dbQuery('SELECT * FROM workout_sessions WHERE id=?', [sessionId]))[0];
    const entries = await dbQuery('SELECT * FROM workout_session_entries WHERE session_id=? ORDER BY id ASC', [sessionId]);
    res.json({ success: true, session: { ...session, plan_name: plan.name }, entries, resumed: false });
  } catch (err) { next(err); }
});

router.get('/sessions/active', requireRole(['member']), async (req, res, next) => {
  try {
    const rows = await dbQuery(`SELECT ws.*, wp.name as plan_name FROM workout_sessions ws LEFT JOIN workout_plans wp ON wp.id=ws.plan_id WHERE ws.member_id=? AND ws.status='active' ORDER BY ws.started_at DESC LIMIT 1`, [req.user.id]);
    if (!rows.length) return res.json({ success: true, session: null, entries: [] });
    const entries = await dbQuery('SELECT * FROM workout_session_entries WHERE session_id=? ORDER BY id ASC', [rows[0].id]);
    res.json({ success: true, session: rows[0], entries });
  } catch (err) { next(err); }
});

router.put('/sessions/:sessionId/entries/:entryId', requireRole(['member']), async (req, res, next) => {
  const { sessionId, entryId } = req.params;
  const { completed_sets, completed_reps, weight_lifted, completed } = req.body;
  try {
    const owner = await dbQuery(`SELECT id FROM workout_sessions WHERE id=? AND member_id=? AND status='active'`, [sessionId, req.user.id]);
    if (!owner.length) return res.status(404).json({ success: false, message: 'Active workout session not found.' });
    await dbQuery(`UPDATE workout_session_entries SET completed_sets=?, completed_reps=?, weight_lifted=?, completed=?, completed_at=? WHERE id=? AND session_id=?`,
      [Math.max(0, asNumber(completed_sets)), Math.max(0, asNumber(completed_reps)), Math.max(0, asNumber(weight_lifted)), completed ? 1 : 0, completed ? new Date().toISOString() : null, entryId, sessionId]);
    const all = await dbQuery('SELECT * FROM workout_session_entries WHERE session_id=?', [sessionId]);
    const done = all.filter(x => Number(x.completed) === 1).length;
    const percent = all.length ? Math.round(done / all.length * 100) : 0;
    const volume = all.reduce((sum, x) => sum + asNumber(x.completed_sets) * asNumber(x.completed_reps) * asNumber(x.weight_lifted), 0);
    await dbQuery('UPDATE workout_sessions SET completion_percent=?, total_volume=? WHERE id=?', [percent, volume, sessionId]);
    res.json({ success: true, completion_percent: percent, total_volume: volume });
  } catch (err) { next(err); }
});

router.post('/sessions/:sessionId/finish', requireRole(['member']), async (req, res, next) => {
  const { sessionId } = req.params;
  try {
    const sessions = await dbQuery(`SELECT * FROM workout_sessions WHERE id=? AND member_id=? AND status='active'`, [sessionId, req.user.id]);
    if (!sessions.length) return res.status(404).json({ success: false, message: 'Active workout session not found.' });
    const entries = await dbQuery('SELECT * FROM workout_session_entries WHERE session_id=?', [sessionId]);
    const completedEntries = entries.filter(x => Number(x.completed) === 1);
    const now = new Date();
    const started = new Date(sessions[0].started_at);
    const duration = Math.max(0, Math.round((now.getTime() - started.getTime()) / 1000));
    const percent = entries.length ? Math.round(completedEntries.length / entries.length * 100) : 0;
    const volume = completedEntries.reduce((sum, x) => sum + asNumber(x.completed_sets) * asNumber(x.completed_reps) * asNumber(x.weight_lifted), 0);
    const today = now.toISOString().split('T')[0];

    for (const entry of completedEntries) {
      await dbQuery(`INSERT INTO workout_logs (member_id, exercise_name, sets_completed, reps_completed, weight_lifted, date_logged) VALUES (?, ?, ?, ?, ?, ?)`,
        [req.user.id, entry.exercise_name, entry.completed_sets, entry.completed_reps, entry.weight_lifted, today]);
    }
    await dbQuery(`UPDATE workout_sessions SET completed_at=?, status='completed', duration_seconds=?, completion_percent=?, total_volume=? WHERE id=?`, [now.toISOString(), duration, percent, volume, sessionId]);
    await dbQuery(`INSERT INTO notifications (user_id, title, message, type) VALUES (?, 'Workout Session Complete', ?, 'achievement')`, [req.user.id, `Great work — ${percent}% completed with ${Math.round(volume).toLocaleString()} lbs total training volume.`]);
    res.json({ success: true, message: 'Workout session completed and synced to your progress.', summary: { duration_seconds: duration, completion_percent: percent, total_volume: volume, exercises_completed: completedEntries.length } });
  } catch (err) { next(err); }
});

router.get('/analytics', requireRole(['member']), async (req, res, next) => {
  try {
    const memberId = req.user.id;
    const sessions = await dbQuery(`SELECT * FROM workout_sessions WHERE member_id=? AND status='completed' ORDER BY completed_at DESC LIMIT 30`, [memberId]);
    const workouts = await dbQuery(`SELECT * FROM workout_logs WHERE member_id=? ORDER BY date_logged ASC`, [memberId]);
    const weights = await dbQuery(`SELECT * FROM weight_logs WHERE member_id=? ORDER BY date_logged ASC`, [memberId]);
    const attendance = await dbQuery(`SELECT * FROM attendance WHERE member_id=? AND direction='in' ORDER BY scan_time DESC`, [memberId]);
    const goals = await dbQuery(`SELECT * FROM fitness_goals WHERE member_id=? ORDER BY start_date DESC`, [memberId]);
    const now = Date.now();
    const last30 = attendance.filter(a => now - new Date(a.scan_time).getTime() <= 30 * 86400000).length;
    const recentWorkouts = workouts.filter(w => now - new Date(w.date_logged).getTime() <= 30 * 86400000);
    const uniqueDays = new Set(recentWorkouts.map(w => w.date_logged)).size;
    const latestWeight = weights.length ? asNumber(weights[weights.length - 1].weight) : null;
    const firstRecentWeight = weights.length ? asNumber(weights[Math.max(0, weights.length - 30)].weight) : null;
    const weightChange = latestWeight !== null && firstRecentWeight !== null ? +(latestWeight - firstRecentWeight).toFixed(1) : 0;
    const avgCompletion = sessions.length ? Math.round(sessions.reduce((s, x) => s + asNumber(x.completion_percent), 0) / sessions.length) : 0;
    const totalVolume = sessions.reduce((s, x) => s + asNumber(x.total_volume), 0);
    const exerciseMap = {};
    for (const w of workouts) {
      if (!exerciseMap[w.exercise_name]) exerciseMap[w.exercise_name] = [];
      exerciseMap[w.exercise_name].push({ date: w.date_logged, weight: asNumber(w.weight_lifted), volume: asNumber(w.sets_completed) * asNumber(w.reps_completed) * asNumber(w.weight_lifted) });
    }
    const strength = Object.entries(exerciseMap).map(([name, logs]) => {
      const first = logs[0]?.weight || 0;
      const latest = logs[logs.length - 1]?.weight || 0;
      const improvement = first > 0 ? Math.round((latest - first) / first * 100) : 0;
      return { exercise: name, first_weight: first, latest_weight: latest, improvement_percent: improvement };
    }).sort((a, b) => b.improvement_percent - a.improvement_percent).slice(0, 5);
    const consistency = Math.min(100, Math.round((uniqueDays / 12) * 100));
    const goalCompletion = goals.length ? Math.round(goals.filter(g => g.status === 'achieved').length / goals.length * 100) : 0;
    const score = Math.round(consistency * 0.35 + avgCompletion * 0.35 + Math.min(100, last30 / 12 * 100) * 0.2 + goalCompletion * 0.1);
    let insight = 'Build consistency by completing your assigned sessions each week.';
    if (score >= 80) insight = 'Excellent momentum. Your consistency and session completion are both in a high-performance range.';
    else if (score >= 60) insight = 'Solid progress. One extra completed training day per week could lift your overall score quickly.';
    else if (uniqueDays >= 6) insight = 'Your attendance is building well; focus on completing more of each planned session.';
    res.json({ success: true, summary: { performance_score: score, consistency_score: consistency, avg_session_completion: avgCompletion, gym_visits_30d: last30, workout_days_30d: uniqueDays, total_session_volume: Math.round(totalVolume), weight_change: weightChange, latest_weight: latestWeight, goal_completion: goalCompletion }, strength, sessions: sessions.slice(0, 8), insight });
  } catch (err) { next(err); }
});

router.get('/trainer/member/:memberId/analytics', requireRole(['trainer', 'admin']), async (req, res, next) => {
  try {
    const { memberId } = req.params;
    const sessions = await dbQuery(`SELECT * FROM workout_sessions WHERE member_id=? AND status='completed' ORDER BY completed_at DESC LIMIT 20`, [memberId]);
    const workoutDays = await dbQuery(`SELECT date_logged, COUNT(*) as exercises FROM workout_logs WHERE member_id=? GROUP BY date_logged ORDER BY date_logged DESC LIMIT 30`, [memberId]);
    const avgCompletion = sessions.length ? Math.round(sessions.reduce((s, x) => s + asNumber(x.completion_percent), 0) / sessions.length) : 0;
    const volume = sessions.reduce((s, x) => s + asNumber(x.total_volume), 0);
    res.json({ success: true, analytics: { completed_sessions: sessions.length, avg_completion: avgCompletion, total_volume: Math.round(volume), active_days: workoutDays.length }, sessions: sessions.slice(0, 6) });
  } catch (err) { next(err); }
});

export default router;
