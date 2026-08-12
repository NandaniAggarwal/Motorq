# Mock Data Generator - Auto Telemetry

## Overview

This service automatically generates realistic vehicle telemetry data and sends it to your Alert Engine - **no manual input required!**

It simulates what Motorq does in production - continuously sending telemetry data from vehicles.

---

## How It Works

```
┌─────────────────────┐
│  MockDataGenerator  │   (automatically runs every 5 seconds)
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│  Generates realistic│
│  vehicle data:      │
│  - Speed changes    │
│  - Fuel consumption │
│  - Odometer updates │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│  ruleEvaluator      │
│  .processTelemetry()│
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│  Alerts triggered   │
│  if rules match!    │
└─────────────────────┘
```

---

## Running the Auto Generator

### Method 1: Local Mode (Recommended for development)

Directly calls `ruleEvaluator.processTelemetry()` - no HTTP server needed!

```bash
# In one terminal, start just MongoDB
mongod

# In another terminal, start the generator
cd backend
node services/mockDataGenerator.js --local
```

### Method 2: HTTP Mode

Sends telemetry via HTTP POST to your server (must be running separately).

```bash
# Terminal 1: Start your server
npm start

# Terminal 2: Start the generator
node services/mockDataGenerator.js --http
```

---

## What Gets Generated

### 3 Simulated Vehicles
```
1HGBH41JXMN109186
2HGBH41JXMN109187
3HGBH41JXMN109188
```

### Telemetry Data (every 5 seconds)

Each vehicle generates:
- **speed_mph**: 45-95 mph (realistic driving patterns with occasional speed spikes)
- **fuel_level_percent**: Decreases over time, auto-refuels when low
- **engine_state**: "running"
- **odometer_miles**: Increases based on speed
- **timestamp**: Auto-incrementing by 5 seconds

---

## Expected Output

When you run the generator, you'll see:

```
╔════════════════════════════════════════════════════════════════╗
║          MOCK DATA GENERATOR - AUTO STARTED                    ║
╠════════════════════════════════════════════════════════════════╣
║  Vehicles simulated: 3
║  Interval: 5 seconds
║  Sending data every 5 seconds automatically...
╚════════════════════════════════════════════════════════════════╝

--- New Telemetry Cycle ---
[MockGenerator] ✓ Sent telemetry for 1HGBH41JXMN109186: speed=65.3mph, fuel=58.2%
[MockGenerator] ✓ Sent telemetry for 2HGBH41JXMN109187: speed=72.1mph, fuel=45.3%
[MockGenerator] ✓ Sent telemetry for 3HGBH41JXMN109188: speed=81.5mph, fuel=67.8%

--- New Telemetry Cycle ---
[RuleEvaluator] Processing telemetry for 1HGBH41JXMN109186: { speed: 65, fuel: 58, windowSize: 5 }
[RuleEvaluator] Processing telemetry for 2HGBH41JXMN109187: { speed: 72, fuel: 45, windowSize: 5 }
[RuleEvaluator] Processing telemetry for 3HGBH41JXMN109188: { speed: 81, fuel: 67, windowSize: 5 }
[RuleEvaluator] ✓ Rule "High Speed Alert" triggered for 3HGBH41JXMN109188
[AlertService] Alert created: High Speed Alert triggered for 3HGBH41JXMN109188...
```

---

## How to Trigger Alerts Automatically

### Step 1: Create a Rule (once)

```bash
curl -X POST http://localhost:3000/api/v1/rules \
  -H "Content-Type: application/json" \
  -d '{
    "name": "High Speed Alert",
    "metric": "speed_mph",
    "operator": "gt",
    "threshold": 80,
    "window_size": 1,
    "severity": "high",
    "alert_message_template": "{{rule_name}} for {{vehicle_id}}: speed {{actual_value}} exceeds {{threshold}}",
    "enabled": true
  }'
```

### Step 2: Start the Generator

```bash
node services/mockDataGenerator.js --local
```

### Step 3: Watch Alerts Trigger

The generator creates speed spikes (80-100 mph) about 15% of the time per vehicle. So every ~20-30 seconds, at least one vehicle should trigger the "speed > 80" alert!

---

## Customization Options

### Change Generation Interval

```javascript
// In mockDataGenerator.js, change:
const CONFIG = {
  intervalMs: 5000,  // Change to 2000 for faster testing
  // ...
};
```

### Change Number of Vehicles

```javascript
// Add more VINs:
const VEHICLES = [
  '1HGBH41JXMN109186',
  '2HGBH41JXMN109187',
  '3HGBH41JXMN109188',
  '4HGBH41JXMN109189',  // Add more
  '5HGBH41JXMN109180'
];
```

### Adjust Speed Spike Frequency

```javascript
// In generateTelemetry():
if (Math.random() < 0.15) {  // Change 0.15 to 0.30 for more alerts
  state.speed_mph = 80 + Math.random() * 20;
}
```

---

## Environment Variables

```env
# For HTTP mode
SERVER_URL=http://localhost:3000

# For different intervals
GENERATOR_INTERVAL_MS=5000
```

---

## CLI Options

```bash
# Local mode (bypasses HTTP, uses ruleEvaluator directly)
node services/mockDataGenerator.js --local

# HTTP mode (sends to server via POST)
node services/mockDataGenerator.js --http

# Custom interval
node services/mockDataGenerator.js --local --interval 2000
```

---

## Why This Simulates Real-World

| Real Motorq | Our Mock Generator |
|-------------|-------------------|
| Vehicles report every ~5 sec | Generates data every 5 sec |
| Random speed variations | Random speed with spikes |
| Fuel decreases over time | Fuel depletes and auto-refuels |
| Different vehicles | 3 different VINs |
| Alerts trigger when speed > threshold | ~15% of pings trigger alerts |

---

## Testing Workflow

1. **Start MongoDB**
   ```bash
   mongod
   ```

2. **Create alert rules** (once)
   ```bash
   # Create high speed rule
   curl -X POST http://localhost:3000/api/v1/rules \
     -H "Content-Type: application/json" \
     -d '{"name":"Speed > 80","metric":"speed_mph","operator":"gt","threshold":80,"window_size":1,"severity":"high","enabled":true}'
   ```

3. **Start auto generator** (leave running)
   ```bash
   node services/mockDataGenerator.js --local
   ```

4. **Watch the console** - see telemetry coming in and alerts triggering!

5. **Check alerts via API** (optional)
   ```bash
   curl http://localhost:3000/api/v1/alerts
   ```

---

## Quick Demo (One-Command)

Want to see everything working in 30 seconds?

```bash
# Terminal 1: MongoDB
mongod

# Terminal 2: Run everything
npm start & sleep 2 && node services/mockDataGenerator.js --local
```

This starts the server, generates mock data, and you can watch alerts appear in ~20-30 seconds when a speed spike occurs!

---

## Files Created

```
backend/
├── services/
│   └── mockDataGenerator.js    ← The auto data generator
└── documentation/
    └── mock_data_generator.md  ← This file
```

No changes to your existing code - just a new service that runs alongside!