import express from 'express';
import { dbQuery, isDbSQLite } from '../config/database.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { validateEquipment, summarizeEquipment } from '../services/equipmentInventory.js';
import { parseTrainerId, validateTrainerProfile } from '../services/trainerManagement.js';

const router = express.Router();
router.use(authenticateToken, requireRole(['admin']));

async function audit(req, action, entityType='', entityId='', details='') {
  try { await dbQuery(`INSERT INTO audit_logs (actor_id, actor_name, actor_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?, ?)`, [req.user.id, req.user.name || 'Admin', req.user.role, action, entityType, String(entityId || ''), details]); } catch (_) {}
}

// Only real trainer accounts are returned. Count distinct valid members
// linked to this trainer through workout plans, rather than plan rows.
const trainerDirectorySql = `
  SELECT u.id, u.name, u.email, u.phone, u.status, u.avatar_url, u.created_at,
         tp.specialties, tp.experience_years, tp.rating, tp.max_clients, tp.bio,
         (SELECT COUNT(DISTINCT wp.member_id)
            FROM workout_plans wp
            JOIN users member ON member.id = wp.member_id AND member.role = 'member'
           WHERE wp.trainer_id = u.id) AS assigned_members
    FROM users u
    LEFT JOIN trainer_profiles tp ON tp.trainer_id = u.id
   WHERE u.role = 'trainer'
`;

router.get('/trainers', async (req, res, next) => {
  try {
    const trainers = await dbQuery(trainerDirectorySql + ' ORDER BY u.name, u.id');
    res.json({ success: true, trainers });
  } catch (error) {
    next(error);
  }
});

router.put('/trainers/:id', async (req, res, next) => {
  const trainerId = parseTrainerId(req.params.id);
  if (trainerId == null) {
    return res.status(400).json({ success: false, message: 'Invalid trainer ID.' });
  }

  let profile;
  try {
    profile = validateTrainerProfile(req.body);
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }

  try {
    const existing = await dbQuery(
      "SELECT id FROM users WHERE id = ? AND role = 'trainer'", [trainerId]
    );
    if (!existing.length) {
      return res.status(404).json({ success: false, message: 'Trainer not found.' });
    }

    // Upsert by the trainer's unique profile key without creating orphan
    // profiles for member or administrator accounts.
    const parameters = [
      trainerId, JSON.stringify(profile.specialties), profile.experience_years,
      profile.rating, profile.max_clients, profile.bio
    ];
    const insert = `INSERT INTO trainer_profiles
      (trainer_id, specialties, experience_years, rating, max_clients, bio)
      VALUES (?, ?, ?, ?, ?, ?)`;
    const conflict = isDbSQLite()
      ? ` ON CONFLICT(trainer_id) DO UPDATE SET
           specialties = excluded.specialties, experience_years = excluded.experience_years,
           rating = excluded.rating, max_clients = excluded.max_clients,
           bio = excluded.bio, updated_at = CURRENT_TIMESTAMP`
      : ` ON DUPLICATE KEY UPDATE
           specialties = VALUES(specialties), experience_years = VALUES(experience_years),
           rating = VALUES(rating), max_clients = VALUES(max_clients),
           bio = VALUES(bio), updated_at = CURRENT_TIMESTAMP`;
    await dbQuery(insert + conflict, parameters);

    await dbQuery(
      "UPDATE users SET status = ? WHERE id = ? AND role = 'trainer'",
      [profile.status, trainerId]
    );
    await audit(req, 'Updated trainer profile', 'trainer', trainerId, `Status: ${profile.status}`);

    const [trainer] = await dbQuery(trainerDirectorySql + ' AND u.id = ?', [trainerId]);
    res.json({ success: true, message: 'Trainer profile updated successfully.', trainer });
  } catch (error) {
    next(error);
  }
});

router.get('/attendance-analytics', async (req,res,next)=>{ try {
  const logs=await dbQuery(`SELECT a.*,u.name member_name FROM attendance a JOIN users u ON u.id=a.member_id ORDER BY a.scan_time DESC LIMIT 300`);
  const byDate={}, byHour={}, memberCounts={};
  logs.forEach(x=>{const d=String(x.scan_time).slice(0,10),h=String(x.scan_time).slice(11,13)||'00'; if(x.direction==='in'){byDate[d]=(byDate[d]||0)+1;byHour[h]=(byHour[h]||0)+1;memberCounts[x.member_name]=(memberCounts[x.member_name]||0)+1;}});
  const uniqueToday=new Set(logs.filter(x=>String(x.scan_time).slice(0,10)===new Date().toISOString().slice(0,10)&&x.direction==='in').map(x=>x.member_id)).size;
  const peak=Object.entries(byHour).sort((a,b)=>b[1]-a[1])[0]||['—',0];
  res.json({success:true,summary:{today_checkins:uniqueToday,peak_hour:peak[0]==='—'?'—':`${peak[0]}:00`,total_scans:logs.length,active_days:Object.keys(byDate).length},daily:Object.entries(byDate).sort().slice(-14).map(([date,count])=>({date,count})),hours:Object.entries(byHour).sort().map(([hour,count])=>({hour,count})),topMembers:Object.entries(memberCounts).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([name,visits])=>({name,visits}))});
} catch(e){next(e)} });

router.get('/membership-expiry', async (req,res,next)=>{ try {
  const rows=await dbQuery(`SELECT m.id,u.id member_id,u.name,u.email,u.phone,mp.name plan_name,m.end_date,m.status,m.auto_renew FROM memberships m JOIN users u ON u.id=m.user_id JOIN membership_plans mp ON mp.id=m.plan_id ORDER BY m.end_date ASC`);
  const now=new Date(); const memberships=rows.map(r=>{const days=Math.ceil((new Date(r.end_date)-now)/86400000);return {...r,days_remaining:days,expiry_band:days<0?'expired':days<=3?'urgent':days<=7?'soon':days<=30?'upcoming':'healthy'}});
  res.json({success:true,memberships,summary:{expired:memberships.filter(x=>x.days_remaining<0).length,urgent:memberships.filter(x=>x.days_remaining>=0&&x.days_remaining<=3).length,soon:memberships.filter(x=>x.days_remaining>3&&x.days_remaining<=7).length,upcoming:memberships.filter(x=>x.days_remaining>7&&x.days_remaining<=30).length}});
} catch(e){next(e)} });

router.get('/finance-analytics', async (req,res,next)=>{ try {
  const payments=await dbQuery(`SELECT p.*,u.name user_name,mp.name plan_name FROM payments p JOIN users u ON u.id=p.user_id LEFT JOIN memberships m ON m.id=p.membership_id LEFT JOIN membership_plans mp ON mp.id=m.plan_id ORDER BY p.created_at ASC`);
  const successful=payments.filter(x=>x.status==='success'); const total=successful.reduce((s,x)=>s+Number(x.amount||0),0); const month={},plan={};
  successful.forEach(x=>{const m=String(x.created_at).slice(0,7);month[m]=(month[m]||0)+Number(x.amount||0);const p=x.plan_name||'Other';plan[p]=(plan[p]||0)+Number(x.amount||0)});
  res.json({success:true,summary:{total_revenue:total,transactions:payments.length,successful:successful.length,average_transaction:successful.length?Math.round(total/successful.length):0},monthly:Object.entries(month).map(([month,revenue])=>({month,revenue})),byPlan:Object.entries(plan).map(([plan,revenue])=>({plan,revenue})).sort((a,b)=>b.revenue-a.revenue),recent:payments.slice(-10).reverse()});
} catch(e){next(e)} });

const equipmentConflict = error => /SQLITE_CONSTRAINT|ER_DUP_ENTRY/.test(String(error.code || '')) || /unique constraint failed: equipment.asset_code/i.test(String(error.message || ''));

router.get('/equipment', async (req, res, next) => {
  try {
    const equipment = await dbQuery('SELECT * FROM equipment ORDER BY name ASC, asset_code ASC');
    res.json({ success: true, equipment, summary: summarizeEquipment(equipment) });
  } catch (error) { next(error); }
});

router.post('/equipment', async (req, res, next) => {
  let data;
  try { data = validateEquipment(req.body); }
  catch (error) { return res.status(400).json({ success: false, message: error.message }); }
  try {
    const duplicate = await dbQuery('SELECT id FROM equipment WHERE UPPER(TRIM(asset_code)) = ?', [data.asset_code]);
    if (duplicate.length) return res.status(409).json({ success: false, message: 'That asset code is already registered.' });
    const result = await dbQuery('INSERT INTO equipment (name,category,asset_code,status,location,last_service_date,next_service_date,notes,quantity,is_sample) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [data.name,data.category,data.asset_code,data.status,data.location,data.last_service_date,data.next_service_date,data.notes,data.quantity,data.is_sample]);
    await audit(req,'Created equipment','equipment',result.insertId,`${data.name} · ${data.quantity} units`);
    res.status(201).json({ success:true,message:'Equipment added.',id:result.insertId });
  } catch (error) {
    if (equipmentConflict(error)) return res.status(409).json({ success:false,message:'That asset code is already registered.' });
    next(error);
  }
});

router.put('/equipment/:id', async (req, res, next) => {
  try {
    const existing = (await dbQuery('SELECT * FROM equipment WHERE id = ?', [req.params.id]))[0];
    if (!existing) return res.status(404).json({ success:false,message:'Equipment record not found.' });
    let data;
    try { data = validateEquipment(req.body, existing); }
    catch (error) { return res.status(400).json({ success:false,message:error.message }); }
    const duplicate = await dbQuery('SELECT id FROM equipment WHERE UPPER(TRIM(asset_code)) = ? AND id <> ?', [data.asset_code,req.params.id]);
    if (duplicate.length) return res.status(409).json({ success:false,message:'That asset code is already registered.' });
    await dbQuery('UPDATE equipment SET name=?,category=?,asset_code=?,status=?,location=?,last_service_date=?,next_service_date=?,notes=?,quantity=?,is_sample=? WHERE id=?',
      [data.name,data.category,data.asset_code,data.status,data.location,data.last_service_date,data.next_service_date,data.notes,data.quantity,data.is_sample,req.params.id]);
    await audit(req,'Updated equipment','equipment',req.params.id,`${data.name} · ${data.quantity} units${Number(existing.is_sample) && !data.is_sample ? ' · stock confirmed' : ''}`);
    res.json({ success:true,message:'Equipment updated.' });
  } catch (error) {
    if (equipmentConflict(error)) return res.status(409).json({ success:false,message:'That asset code is already registered.' });
    next(error);
  }
});

router.delete('/equipment/:id', async (req, res, next) => {
  try {
    const result = await dbQuery('DELETE FROM equipment WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ success:false,message:'Equipment record not found.' });
    await audit(req,'Deleted equipment','equipment',req.params.id);
    res.json({ success:true,message:'Equipment removed.' });
  } catch (error) { next(error); }
});
router.get('/audit-logs',async(req,res,next)=>{try{const logs=await dbQuery('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 250');res.json({success:true,logs});}catch(e){next(e)}});

export default router;
