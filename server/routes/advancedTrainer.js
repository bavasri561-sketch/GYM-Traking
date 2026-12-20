import express from 'express';
import { dbQuery } from '../config/database.js';
import { EXERCISE_CATALOG } from '../config/exerciseCatalog.js';
import { aggregateTrainerPerformance, PERFORMANCE_PERIODS } from '../services/trainerPerformance.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { positiveId, validateAppointment } from '../services/appointments.js';
const router=express.Router(); router.use(authenticateToken,requireRole(['trainer']));
async function audit(req,action,type='',id='',details=''){try{await dbQuery('INSERT INTO audit_logs (actor_id,actor_name,actor_role,action,entity_type,entity_id,details) VALUES (?,?,?,?,?,?,?)',[req.user.id,req.user.name||'Trainer',req.user.role,action,type,String(id||''),details]);}catch(_){}}
router.get('/exercise-library',async(req,res,next)=>{try{const exercises=await dbQuery('SELECT * FROM exercise_library ORDER BY muscle_group,name');res.json({success:true,exercises,presets:EXERCISE_CATALOG});}catch(e){next(e)}});
router.post('/exercise-library',async(req,res,next)=>{try{const {name,muscle_group,equipment,difficulty,instructions}=req.body;if(!name||!muscle_group)return res.status(400).json({success:false,message:'Exercise name and muscle group are required.'});const r=await dbQuery('INSERT INTO exercise_library (name,muscle_group,equipment,difficulty,instructions,created_by) VALUES (?,?,?,?,?,?)',[name,muscle_group,equipment||'',difficulty||'Beginner',instructions||'',req.user.id]);await audit(req,'Added exercise','exercise',r.insertId,name);res.status(201).json({success:true,message:'Exercise added to library.'});}catch(e){next(e)}});
router.put('/exercise-library/:id',async(req,res,next)=>{try{const {name,muscle_group,equipment,difficulty,instructions}=req.body;await dbQuery('UPDATE exercise_library SET name=?,muscle_group=?,equipment=?,difficulty=?,instructions=? WHERE id=?',[name,muscle_group,equipment||'',difficulty||'Beginner',instructions||'',req.params.id]);await audit(req,'Updated exercise','exercise',req.params.id,name);res.json({success:true,message:'Exercise updated.'});}catch(e){next(e)}});
router.delete('/exercise-library/:id',async(req,res,next)=>{try{await dbQuery('DELETE FROM exercise_library WHERE id=?',[req.params.id]);await audit(req,'Deleted exercise','exercise',req.params.id);res.json({success:true,message:'Exercise deleted.'});}catch(e){next(e)}});

router.get('/body-measurements',async(req,res,next)=>{try{const members=await dbQuery(`SELECT DISTINCT u.id,u.name,u.avatar_url FROM users u JOIN workout_plans wp ON wp.member_id=u.id WHERE wp.trainer_id=? AND u.role='member' ORDER BY u.name`,[req.user.id]);const measurements=await dbQuery(`SELECT bm.*,u.name member_name FROM body_measurements bm JOIN users u ON u.id=bm.member_id WHERE bm.trainer_id=? ORDER BY bm.measured_at DESC,bm.id DESC`,[req.user.id]);res.json({success:true,members,measurements});}catch(e){next(e)}});
router.post('/body-measurements',async(req,res,next)=>{try{const {member_id,weight,body_fat,chest,waist,arms,thighs,notes,measured_at}=req.body;if(!member_id||!measured_at)return res.status(400).json({success:false,message:'Member and measurement date are required.'});const r=await dbQuery('INSERT INTO body_measurements (member_id,trainer_id,weight,body_fat,chest,waist,arms,thighs,notes,measured_at) VALUES (?,?,?,?,?,?,?,?,?,?)',[member_id,req.user.id,weight||null,body_fat||null,chest||null,waist||null,arms||null,thighs||null,notes||'',measured_at]);await audit(req,'Recorded body measurements','member',member_id,`Measurement #${r.insertId}`);res.status(201).json({success:true,message:'Body measurements recorded.'});}catch(e){next(e)}});

// Appointments remain linked to the real trainer and member accounts.
async function notifyAppointment(req, appointment, title) {
  // The appointment is already saved. A notification failure should never
  // make the trainer retry and accidentally create a second appointment.
  try {
    await dbQuery(
      'INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)',
      [appointment.member_id, title,
        `${req.user.name || 'Your trainer'}: ${appointment.purpose} · ${appointment.appointment_date} at ${appointment.appointment_time} (${appointment.duration_minutes} min). Status: ${appointment.status}. View My Appointments.`,
        'appointment']
    );
  } catch (error) {
    console.warn('Appointment notification could not be saved:', error.message);
  }
}

router.get('/appointments', async (req, res, next) => {
  try {
    const members = await dbQuery(`
      SELECT DISTINCT u.id, u.name FROM users u
      JOIN workout_plans wp ON wp.member_id = u.id
      WHERE wp.trainer_id = ? AND u.role = 'member' ORDER BY u.name
    `, [req.user.id]);
    const appointments = await dbQuery(`
      SELECT a.*, u.name AS member_name FROM appointments a
      JOIN users u ON u.id = a.member_id AND u.role = 'member'
      WHERE a.trainer_id = ?
      ORDER BY a.appointment_date DESC, a.appointment_time DESC, a.id DESC
    `, [req.user.id]);
    res.json({ success: true, members, appointments });
  } catch (error) { next(error); }
});

router.post('/appointments', async (req, res, next) => {
  let data;
  try { data = validateAppointment(req.body); }
  catch (error) { return res.status(400).json({ success: false, message: error.message }); }
  try {
    const members = await dbQuery(`
      SELECT DISTINCT u.id FROM users u JOIN workout_plans wp ON wp.member_id = u.id
      WHERE u.id = ? AND u.role = 'member' AND wp.trainer_id = ?
    `, [data.member_id, req.user.id]);
    if (!members.length) {
      return res.status(403).json({ success: false, message: 'Choose a member assigned to you.' });
    }
    const result = await dbQuery(`
      INSERT INTO appointments
      (trainer_id, member_id, appointment_date, appointment_time, duration_minutes, purpose, status, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [req.user.id, data.member_id, data.appointment_date, data.appointment_time,
      data.duration_minutes, data.purpose, data.status, data.notes]);
    await audit(req, 'Created appointment', 'appointment', result.insertId, data.purpose);
    await notifyAppointment(req, data, 'New trainer appointment');
    res.status(201).json({ success: true, id: result.insertId, message: 'Appointment scheduled. The member can view it on their dashboard.' });
  } catch (error) { next(error); }
});

router.put('/appointments/:id', async (req, res, next) => {
  const id = positiveId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'Invalid appointment ID.' });
  try {
    const [existing] = await dbQuery(
      'SELECT * FROM appointments WHERE id = ? AND trainer_id = ?', [id, req.user.id]
    );
    if (!existing) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    let data;
    try { data = validateAppointment(req.body, existing); }
    catch (error) { return res.status(400).json({ success: false, message: error.message }); }
    await dbQuery(`
      UPDATE appointments SET status = ?, appointment_date = ?, appointment_time = ?,
        duration_minutes = ?, purpose = ?, notes = ? WHERE id = ? AND trainer_id = ?
    `, [data.status, data.appointment_date, data.appointment_time, data.duration_minutes,
      data.purpose, data.notes, id, req.user.id]);
    await audit(req, 'Updated appointment', 'appointment', id, data.status);
    if (['status', 'appointment_date', 'appointment_time', 'duration_minutes', 'purpose']
      .some(key => String(existing[key] ?? '') !== String(data[key]))) {
      await notifyAppointment(req, data, data.status === 'cancelled' ? 'Trainer appointment cancelled'
        : data.status === 'completed' ? 'Trainer appointment completed' : 'Trainer appointment updated');
    }
    res.json({ success: true, message: 'Appointment updated.' });
  } catch (error) { next(error); }
});

// The query is read-only and derives the trainer ID exclusively from the authenticated token.
router.get('/performance', async (req, res, next) => {
  try {
    const period = req.query.period ?? 'all';
    if (typeof period !== 'string' || !PERFORMANCE_PERIODS.includes(period)) {
      return res.status(400).json({ success: false, message: 'Choose a period of 30, 90, 180 or all.' });
    }
    const trainerId = req.user.id;
    const [plans, sessions, appointments] = await Promise.all([
      dbQuery(`SELECT wp.id, wp.member_id, wp.created_at, u.name AS member_name
        FROM workout_plans wp LEFT JOIN users u ON u.id = wp.member_id
        WHERE wp.trainer_id = ? ORDER BY wp.created_at DESC, wp.id DESC`, [trainerId]),
      dbQuery(`SELECT ws.id, ws.member_id, ws.plan_id, ws.started_at, ws.completed_at,
        ws.status, ws.total_volume, ws.duration_seconds, ws.completion_percent,
        wp.name AS plan_name, u.name AS member_name
        FROM workout_sessions ws
        JOIN workout_plans wp ON wp.id = ws.plan_id AND wp.member_id = ws.member_id
        LEFT JOIN users u ON u.id = ws.member_id
        WHERE wp.trainer_id = ?`, [trainerId]),
      dbQuery(`SELECT a.id, a.member_id, a.appointment_date, a.status, u.name AS member_name
        FROM appointments a LEFT JOIN users u ON u.id = a.member_id
        WHERE a.trainer_id = ?`, [trainerId])
    ]);
    res.json(aggregateTrainerPerformance({ plans, sessions, appointments, period }));
  } catch (error) { next(error); }
});
export default router;
