const axios = require('axios');
const ruleEvaluator = require('./ruleEvaluator');

// Configuration
const CONFIG = {
  // How often to generate telemetry (in milliseconds)
  intervalMs: 5000,  // Every 5 seconds

  // Number of vehicles to simulate
  vehicleCount: 3,

  // Server URL where telemetry will be sent
  serverUrl: process.env.SERVER_URL || 'http://localhost:3000',

  // Enable console output
  verbose: true
};

// Pre-defined vehicle VINs (17-character format)
const VEHICLES = [
  '1HGBH41JXMN109186',
  '2HGBH41JXMN109187',
  '3HGBH41JXMN109188',
  '4HGBH41JXMN109189',
  '5HGBH41JXMN109180',
  '6HGBH41JXMN109181',
  '7HGBH41JXMN109182',
  '8HGBH41JXMN109183',
  '9HGBH41JXMN109184',
  'AHGBH41JXMN109185',
  'BHGBH41JXMN109186',
  'CHGBH41JXMN109187',
  'DHGBH41JXMN109188',
  'EHGBH41JXMN109189',
  'FHGBH41JXMN109180',
  'GHGBH41JXMN109181',
  'HHGBH41JXMN109182',
  'IHGBH41JXMN109183',
  'JHGBH41JXMN109184',
  'KHGBH41JXMN109185'
];

// Vehicle state trackers (maintains realistic behavior)
const vehicleStates = new Map();

// Initialize vehicle states with realistic starting values
VEHICLES.forEach(vin => {
  vehicleStates.set(vin, {
    speed_mph: 45 + Math.random() * 20,
    fuel_level_percent: 60 + Math.random() * 30,
    engine_state: 'running',
    odometer_miles: 30000 + Math.random() * 50000,
    lastTimestamp: new Date(),
    // Behavior patterns
    accelerationTrend: 0,
    fuelConsumptionRate: 0.01 + Math.random() * 0.02
  });
});

// Generate realistic telemetry for a vehicle
function generateTelemetry(vin) {
  const state = vehicleStates.get(vin);

  // Update timestamp (5 seconds have passed)
  state.lastTimestamp = new Date(state.lastTimestamp.getTime() + 5000);

  // Simulate speed behavior (realistic driving patterns)
  // Speed tends to stay around a target with small variations
  const targetSpeed = 55 + Math.random() * 20; // 55-75 mph range
  state.speed_mph += (targetSpeed - state.speed_mph) * 0.1;

  // Occasional speed spikes (to trigger alerts)
  if (Math.random() < 0.15) {
    state.speed_mph = 80 + Math.random() * 20; // 80-100 mph spike
  }

  // Fuel decreases slowly
  state.fuel_level_percent -= state.fuelConsumptionRate;
  if (state.fuel_level_percent < 5) {
    state.fuel_level_percent = 90 + Math.random() * 10; // Refuel
  }

  // Odometer increases
  state.odometer_miles += (state.speed_mph / 3600) * 5; // 5 seconds of driving

  // Build telemetry payload
  const telemetry = {
    vehicle_id: vin,
    timestamp: state.lastTimestamp.toISOString(),
    speed_mph: Math.round(state.speed_mph * 10) / 10,
    fuel_level_percent: Math.round(state.fuel_level_percent * 10) / 10,
    engine_state: state.engine_state,
    odometer_miles: Math.round(state.odometer_miles * 10) / 10
  };

  return telemetry;
}

// Send telemetry to the server
async function sendTelemetry(telemetry) {
  try {
    const response = await axios.post(
      `${CONFIG.serverUrl}/api/v1/telemetry`,
      telemetry,
      { timeout: 5000 }
    );

    if (CONFIG.verbose) {
      console.log(`[MockGenerator] ✓ Sent telemetry for ${telemetry.vehicle_id}:`,
        `speed=${telemetry.speed_mph}mph, fuel=${telemetry.fuel_level_percent}%`);
    }

    return response.data;
  } catch (error) {
    console.error(`[MockGenerator] ✗ Failed to send telemetry for ${telemetry.vehicle_id}:`,
      error.message);
    return null;
  }
}

// Generate and send telemetry for all vehicles
async function generateCycle() {
  if (CONFIG.verbose) {
    console.log('\n--- New Telemetry Cycle ---');
  }

  const promises = VEHICLES.map(vin => {
    const telemetry = generateTelemetry(vin);
    return sendTelemetry(telemetry);
  });

  await Promise.all(promises);
}

// Start the automatic data generation
function start(options = {}) {
  const interval = options.intervalMs || CONFIG.intervalMs;
  const vehicles = options.vehicles || CONFIG.vehicleCount;

  console.log('\n╔════════════════════════════════════════════════════════════════╗');
  console.log('║          MOCK DATA GENERATOR - AUTO STARTED                    ║');
  console.log('╠════════════════════════════════════════════════════════════════╣');
  console.log(`║  Vehicles simulated: ${vehicles}`);
  console.log(`║  Interval: ${interval / 1000} seconds`);
  console.log(`║  Server URL: ${CONFIG.serverUrl}`);
  console.log('║  Sending data every 5 seconds automatically...');
  console.log('╚════════════════════════════════════════════════════════════════╝');
  console.log('\n[MockGenerator] Generating telemetry data automatically...');
  console.log('[MockGenerator] You can now watch alerts being triggered in the console!');
  console.log('[MockGenerator] Press Ctrl+C to stop.\n');

  // Run first cycle immediately
  generateCycle();

  // Set up recurring generation
  const intervalId = setInterval(generateCycle, interval);

  return intervalId;
}

// Stop the generator
function stop(intervalId) {
  if (intervalId) {
    clearInterval(intervalId);
    console.log('[MockGenerator] Stopped.');
  }
}

// Alternative: Direct integration with ruleEvaluator (bypasses HTTP)
async function generateAndProcessLocally() {
  for (const vin of VEHICLES) {
    const telemetry = generateTelemetry(vin);
    await ruleEvaluator.processTelemetry(telemetry);

    if (CONFIG.verbose) {
      console.log(`[MockGenerator] Processed locally: ${vin} - speed=${telemetry.speed_mph}`);
    }
  }
}

// Start local processing (no HTTP needed)
function startLocal(options = {}) {
  const interval = options.intervalMs || CONFIG.intervalMs;

  console.log('\n╔════════════════════════════════════════════════════════════════╗');
  console.log('║       MOCK DATA GENERATOR - LOCAL MODE (NO HTTP)               ║');
  console.log('╠════════════════════════════════════════════════════════════════╣');
  console.log(`║  Vehicles: ${VEHICLES.length}`);
  console.log(`║  Interval: ${interval / 1000} seconds`);
  console.log('║  Sending directly to ruleEvaluator (bypasses HTTP)');
  console.log('╚════════════════════════════════════════════════════════════════╝');

  // Run first cycle immediately
  generateAndProcessLocally();

  // Set up recurring generation
  return setInterval(generateAndProcessLocally, interval);
}

module.exports = {
  start,
  stop,
  startLocal,
  generateTelemetry,
  VEHICLES,
  generateCycle
};