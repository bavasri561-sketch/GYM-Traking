-- Gym Membership and Workout Tracking System - Database Schema

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE NULL,
  phone VARCHAR(20) UNIQUE NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'member',
  status VARCHAR(20) NOT NULL DEFAULT 'pending_otp',
  avatar_url TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS otp_verifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INT NOT NULL,
  code VARCHAR(6) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Durable, hashed email OTP state. The old plaintext table is no longer used.
CREATE TABLE IF NOT EXISTS email_otp_challenges (
  user_id INTEGER PRIMARY KEY,
  nonce VARCHAR(48) NOT NULL,
  code_digest VARCHAR(64) NOT NULL,
  issued_at_ms BIGINT NOT NULL,
  expires_at_ms BIGINT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  delivery_status VARCHAR(20) NOT NULL,
  window_start_ms BIGINT NOT NULL,
  send_count INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS membership_plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name VARCHAR(100) NOT NULL,
  description TEXT NULL,
  duration_months INT NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  features TEXT NULL
);

CREATE TABLE IF NOT EXISTS memberships (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INT NOT NULL,
  plan_id INT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  auto_renew BOOLEAN NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INT NOT NULL,
  membership_id INT NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  payment_method VARCHAR(50) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'success',
  transaction_id VARCHAR(100) NOT NULL,
  receipt_url VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS workout_plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  trainer_id INT NOT NULL,
  member_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  description TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS exercises (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id INT NOT NULL,
  exercise_name VARCHAR(100) NOT NULL,
  sets INT NOT NULL,
  reps INT NOT NULL,
  weight_lbs INT NOT NULL,
  day_of_week VARCHAR(40) NOT NULL,
  notes TEXT NULL
);

CREATE TABLE IF NOT EXISTS workout_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INT NOT NULL,
  exercise_name VARCHAR(100) NOT NULL,
  sets_completed INT NOT NULL,
  reps_completed INT NOT NULL,
  weight_lifted INT NOT NULL,
  date_logged DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS fitness_goals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INT NOT NULL,
  type VARCHAR(50) NOT NULL,
  target_value DECIMAL(10, 2) NOT NULL,
  current_value DECIMAL(10, 2) NOT NULL,
  start_date DATE NOT NULL,
  target_date DATE NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active'
);

CREATE TABLE IF NOT EXISTS weight_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INT NOT NULL,
  weight DECIMAL(5, 2) NOT NULL,
  date_logged DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS calorie_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INT NOT NULL,
  calories_consumed INT NOT NULL,
  calories_burned INT NOT NULL,
  date_logged DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INT NOT NULL,
  scan_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  direction VARCHAR(10) NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT 0,
  type VARCHAR(50) NOT NULL DEFAULT 'general',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Advanced Smart Fitness Modules
CREATE TABLE IF NOT EXISTS member_fitness_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INT NOT NULL UNIQUE,
  primary_goal VARCHAR(50) NOT NULL DEFAULT 'general_fitness',
  fitness_level VARCHAR(30) NOT NULL DEFAULT 'beginner',
  preferred_days INT NOT NULL DEFAULT 3,
  preferred_focus VARCHAR(100) NULL,
  experience_months INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS trainer_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  trainer_id INT NOT NULL UNIQUE,
  specialties TEXT NULL,
  experience_years INT NOT NULL DEFAULT 1,
  rating DECIMAL(3,2) NOT NULL DEFAULT 4.8,
  max_clients INT NOT NULL DEFAULT 30,
  bio TEXT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS workout_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INT NOT NULL,
  plan_id INT NULL,
  started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  total_volume DECIMAL(12,2) NOT NULL DEFAULT 0,
  duration_seconds INT NOT NULL DEFAULT 0,
  completion_percent INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS workout_session_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INT NOT NULL,
  exercise_id INT NULL,
  exercise_name VARCHAR(100) NOT NULL,
  target_sets INT NOT NULL DEFAULT 0,
  target_reps INT NOT NULL DEFAULT 0,
  completed_sets INT NOT NULL DEFAULT 0,
  completed_reps INT NOT NULL DEFAULT 0,
  weight_lifted DECIMAL(8,2) NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT 0,
  completed_at TIMESTAMP NULL
);

-- Professional Admin & Trainer Operations Modules
CREATE TABLE IF NOT EXISTS equipment (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name VARCHAR(120) NOT NULL,
  category VARCHAR(80) NOT NULL,
  asset_code VARCHAR(50) NOT NULL UNIQUE,
  quantity INT NOT NULL DEFAULT 1,
  is_sample INT NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL DEFAULT 'operational',
  location VARCHAR(100) NULL,
  last_service_date DATE NULL,
  next_service_date DATE NULL,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS exercise_library (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name VARCHAR(120) NOT NULL,
  muscle_group VARCHAR(80) NOT NULL,
  equipment VARCHAR(100) NULL,
  difficulty VARCHAR(30) NOT NULL DEFAULT 'Beginner',
  instructions TEXT NULL,
  created_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS body_measurements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INT NOT NULL,
  trainer_id INT NOT NULL,
  weight DECIMAL(6,2) NULL,
  body_fat DECIMAL(5,2) NULL,
  chest DECIMAL(6,2) NULL,
  waist DECIMAL(6,2) NULL,
  arms DECIMAL(6,2) NULL,
  thighs DECIMAL(6,2) NULL,
  notes TEXT NULL,
  measured_at DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS appointments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  trainer_id INT NOT NULL,
  member_id INT NOT NULL,
  appointment_date DATE NOT NULL,
  appointment_time VARCHAR(10) NOT NULL,
  duration_minutes INT NOT NULL DEFAULT 60,
  purpose VARCHAR(150) NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'scheduled',
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INT NULL,
  actor_name VARCHAR(100) NULL,
  actor_role VARCHAR(30) NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(50) NULL,
  entity_id VARCHAR(50) NULL,
  details TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tracks one-time reference data upgrades without restoring deleted items.
CREATE TABLE IF NOT EXISTS app_migrations (
  name VARCHAR(120) PRIMARY KEY
);
