import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dbQuery, isDbSQLite } from './database.js';
import { initializeEquipmentInventory } from './equipmentInventory.js';
import { EXERCISE_CATALOG } from './exerciseCatalog.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function initializeAndSeedDatabase() {
  console.log('🔄 Initializing fresh Pulse Gym database schema...');
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  const queries = schemaSql
    .split(';')
    .map(query => query.trim())
    .filter(Boolean);

  for (const query of queries) {
    await dbQuery(query);
  }

  const otpMigration = 'email_otp_secure_v1';
  if (!(await dbQuery('SELECT name FROM app_migrations WHERE name = ?', [otpMigration])).length) {
    await dbQuery('DELETE FROM otp_verifications');
    await dbQuery("DELETE FROM notifications WHERE title IN ('Activation OTP Code Sent', 'New OTP Verification Sent', 'Resent Verification OTP')");
    await dbQuery('INSERT INTO app_migrations (name) VALUES (?)', [otpMigration]);
  }

  // Keep the system free of demo users, memberships, payments, logs and
  // appointments. Reference catalogues and explicitly labelled equipment
  // starter inventory are initialized separately.
  const planRows = await dbQuery('SELECT COUNT(*) AS count FROM membership_plans');
  const planCount = Number(planRows[0]?.count || 0);

  if (planCount === 0) {
    await dbQuery(`
      INSERT INTO membership_plans (name, description, duration_months, price, features) VALUES
      ('Monthly Starter', 'Flexible access for members starting their fitness journey.', 1, 10000, '["Gym Floor Access","Locker Room","Fitness Assessment"]'),
      ('Semi-Annual Shred', 'Six months of consistent training with expanded benefits.', 6, 15000, '["Gym Floor Access","Locker Room","Group Fitness Classes","2 Personal Training Sessions"]'),
      ('Annual Elite', 'Premium annual access for long-term fitness progress.', 12, 24000, '["Full Gym Access","Unlimited Group Fitness Classes","6 Personal Training Sessions","Customized Diet Plan"]')
    `);
    console.log('✅ Membership plan catalogue initialized.');
  }

  // Add only reference exercises, never fake member activity or assigned plans.
  const migration = 'default_exercise_catalog_v1';
  const seeded = await dbQuery('SELECT name FROM app_migrations WHERE name = ?', [migration]);
  if (!seeded.length) {
    for (const exercise of EXERCISE_CATALOG) {
      const existing = await dbQuery('SELECT id FROM exercise_library WHERE LOWER(TRIM(name)) = LOWER(?)', [exercise.name]);
      if (!existing.length) {
        await dbQuery(
          'INSERT INTO exercise_library (name, muscle_group, equipment, difficulty, instructions) VALUES (?, ?, ?, ?, ?)',
          [exercise.name, exercise.muscle_group, exercise.equipment, exercise.difficulty, exercise.instructions]
        );
      }
    }
    await dbQuery('INSERT INTO app_migrations (name) VALUES (?)', [migration]);
    console.log('✅ Default exercise catalogue initialized.');
  }
  const equipment = await initializeEquipmentInventory(dbQuery, isDbSQLite());
  if (equipment.seeded) console.log(`✅ Initialized ${equipment.seeded} labelled starter equipment records.`);
  console.log('✅ Database ready — no demo member/trainer/admin activity was seeded.');
}
