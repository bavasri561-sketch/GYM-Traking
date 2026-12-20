import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import { connectDatabase } from './config/database.js';
import { initializeAndSeedDatabase } from './config/seeder.js';

// Route imports
import authRouter from './routes/auth.js';
import membershipRouter from './routes/memberships.js';
import trainerRouter from './routes/trainer.js';
import memberRouter from './routes/member.js';
import attendanceRouter from './routes/attendance.js';
import notificationRouter from './routes/notifications.js';
import smartFitnessRouter from './routes/smartFitness.js';
import advancedAdminRouter from './routes/advancedAdmin.js';
import advancedTrainerRouter from './routes/advancedTrainer.js';

const app = express();
const PORT = process.env.PORT || 5000;

// Enable CORS with support for local dev environment
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '8mb' }));

// Main request logger middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.originalUrl}`);
  next();
});

// Register routers
app.use('/api/auth', authRouter);
app.use('/api/memberships', membershipRouter);
app.use('/api/trainer', trainerRouter);
app.use('/api/member', memberRouter);
app.use('/api/attendance', attendanceRouter);
app.use('/api/notifications', notificationRouter);
app.use('/api/smart-fitness', smartFitnessRouter);
app.use('/api/admin-pro', advancedAdminRouter);
app.use('/api/trainer-pro', advancedTrainerRouter);

// Basic health check route
app.get('/', (req, res) => {
  res.json({
    status: 'online',
    message: 'Pulse Gym Membership & Workout Tracking API is running',
    timestamp: new Date()
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('💥 Global Error Handler Triggered:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'An unexpected server error occurred.'
  });
});

// Self-healing database initialization and server launch
async function startServer() {
  try {
    // 1. Connect to Database (MySQL with SQLite automatic fallback)
    await connectDatabase();

    // 2. Run Tables Initialization and Seeding
    await initializeAndSeedDatabase();

    // 3. Bind server port
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 Pulse Gym Backend Server started on port ${PORT}`);
      console.log(`📡 Local API: http://localhost:${PORT}`);
      console.log(`📱 Mobile/LAN API: http://<YOUR-PC-IP>:${PORT}`);
    });
  } catch (error) {
    console.error('❌ CRITICAL: Failed to launch backend services:', error);
    process.exit(1);
  }
}

startServer();
