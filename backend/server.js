require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

// Services
const ruleEvaluator = require('./services/ruleEvaluator');
const mockDataGenerator = require('./services/mockDataGenerator');

// Routes
const telemetryRoutes = require('./routes/telemetryRoutes');
const ruleRoutes = require('./routes/ruleRoutes');
const alertRoutes = require('./routes/alertRoutes');

// Configuration
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/telematics';
const ALERT_COOLDOWN_MINUTES = parseInt(process.env.ALERT_COOLDOWN_MINUTES) || 5;

// Initialize Express app
const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// API Routes
app.use('/api/v1/telemetry', telemetryRoutes);
app.use('/api/v1/rules', ruleRoutes);
app.use('/api/v1/alerts', alertRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('[Server] Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Initialize the Rule Evaluator
async function initializeRuleEvaluator() {
  console.log('[Server] Initializing Rule Evaluator...');
  await ruleEvaluator.initialize();
  console.log(`[Server] Alert cooldown: ${ALERT_COOLDOWN_MINUTES} minutes`);
  console.log(`[Server] Rule Evaluator stats:`, ruleEvaluator.getStats());
}

/**
 * Connect to MongoDB
 */
async function connectDatabase() {
  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    console.log('[Server] Connected to MongoDB');
  } catch (error) {
    console.error('[Server] Failed to connect to MongoDB:', error.message);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('[Server] SIGTERM received, shutting down gracefully...');
  await mongoose.connection.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('[Server] SIGINT received, shutting down gracefully...');
  await mongoose.connection.close();
  process.exit(0);
});

// Start the server
async function start() {
  console.log('  Telematics Alert Rule Engine');

  // Connect to database
  await connectDatabase();

  // Initialize the rule evaluator
  await initializeRuleEvaluator();

  // Start HTTP server
  app.listen(PORT, () => {
    console.log(`[Server] API listening on port ${PORT}`);
    console.log(`[Server] Health check: http://localhost:${PORT}/health`);
    console.log('===========================================');

    // Auto-start mock data generator if enabled
    if (process.env.AUTO_GENERATE_TELEMETRY === 'true') {
      console.log('\n[Server] AUTO_GENERATE_TELEMETRY enabled - Starting mock data generator...\n');
      mockDataGenerator.startLocal();
    }
  });
}

// Run
start().catch(error => {
  console.error('[Server] Fatal error during startup:', error);
  process.exit(1);
});

module.exports = app;