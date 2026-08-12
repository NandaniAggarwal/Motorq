# Rule Evaluator & Sliding Window - Complete Flow

## Overview

This document explains how telemetry data flows through the system, how the sliding window mechanism works, and how to test the entire pipeline using Postman.

---

## Architecture Flow

```
┌─────────────┐     POST /api/v1/telemetry     ┌──────────────────────┐
│   Client    │ ──────────────────────────────▶│  TelemetryController │
│  (Postman)  │                                │  (telemetryController)│
└─────────────┘                                └──────────┬───────────┘
                                                         │
                                                         ▼
                                               ┌──────────────────────┐
                                               │  ruleEvaluator.js    │
                                               │  .processTelemetry() │
                                               └──────────┬───────────┘
                                                         │
                        ┌────────────────────────────────┼────────────────────────────────┐
                        │                                │                                │
                        ▼                                ▼                                ▼
              ┌─────────────────┐              ┌─────────────────┐              ┌─────────────────┐
              │ persistTelemetry│              │  Sliding Window │              │  Rule Evaluation│
              │    (InfoModel)  │              │   (In-Memory)   │              │   (activeRules) │
              └─────────────────┘              └────────┬────────┘              └────────┬────────┘
                                                        │                                │
                                                        │   window.slice(-N)             │
                                                        │   (gets last N entries)        │
                                                        └────────────────────────────────┘
                                                                         │
                                                                         ▼
                                                               ┌─────────────────┐
                                                               │  alertService   │
                                                               │  .createAlert() │
                                                               └─────────────────┘
```

---

## Step-by-Step Flow

### Step 1: Rule Creation (One-time setup)

```javascript
// When you create a rule via POST /api/v1/rules:
// POST body:
{
  "name": "Speed Monitoring",
  "metric": "speed_mph",
  "operator": "gt",
  "threshold": 80,
  "window_size": 3,      // ← This is critical!
  "severity": "high",
  "enabled": true
}
```

**What happens:**
1. Rule saved to MongoDB (`RuleModel`)
2. `ruleEvaluator.loadRules()` called automatically
3. `ruleEvaluator.activeRules` array updated with this rule
4. `ruleEvaluator.maxWindowSize` recalculated (max of all `window_size` values)

---

### Step 2: Telemetry Ingestion (Every POST request)

```
POST /api/v1/telemetry
Body:
{
  "vehicle_id": "1HGBH41JXMN109186",
  "timestamp": "2026-08-12T10:00:00Z",
  "speed_mph": 85,
  "fuel_level_percent": 50,
  "engine_state": "running",
  "odometer_miles": 12345
}
```

**What happens in `ruleEvaluator.processTelemetry()`:**

```javascript
async processTelemetry(telemetry) {
  // 1. Persist to MongoDB
  await this.persistTelemetry(telemetry);

  // 2. Get or create sliding window for this vehicle
  const window = this.getOrCreateWindow(telemetry.vehicle_id);

  // 3. Insert telemetry into window (SORTED by timestamp)
  this.insertSorted(window, { ...telemetry, timestamp });
  
  // 4. Evaluate all applicable rules
  for (const rule of this.activeRules) {
    if (this.ruleApplies(rule, vehicleId)) {
      const conditionMet = this.evaluateRule(rule, telemetry, window);
      if (conditionMet) {
        await alertService.createAlert(...);
      }
    }
  }
}
```

---

## Sliding Window Mechanism - Deep Dive

### Data Structure

```javascript
// In RuleEvaluator constructor:
this.slidingWindows = new Map();

// Structure:
// slidingWindows = {
//   "1HGBH41JXMN109186": [entry1, entry2, entry3, ...],
//   "VIN222222222222222": [entryA, entryB, entryC, ...],
//   ...
// }
```

### `getOrCreateWindow()` - Per Vehicle Storage

```javascript
getOrCreateWindow(vehicleId) {
  if (!this.slidingWindows.has(vehicleId)) {
    this.slidingWindows.set(vehicleId, []);  // Create empty array
  }
  return this.slidingWindows.get(vehicleId);
}
```

**Key Point:** Each vehicle gets its own separate array (window). Data from different vehicles never mixes.

---

### `insertSorted()` - How Data Gets Into the Window

```javascript
insertSorted(window, telemetry) {
  // 1. Convert timestamp to milliseconds
  const insertTimestamp = new Date(telemetry.timestamp).getTime();

  // 2. Binary search to find insertion position
  let left = 0, right = window.length;
  while (left < right) {
    const mid = Math.floor((left + right) / 2);
    const midTimestamp = new Date(window[mid].timestamp).getTime();
    
    if (insertTimestamp <= midTimestamp) {
      right = mid;
    } else {
      left = mid + 1;
    }
  }

  // 3. Insert at correct position (maintains sorted order!)
  window.splice(left, 0, telemetry);

  // 4. Prune old entries (keep maxWindowSize * 2 entries)
  const pruneSize = this.maxWindowSize * 2;
  if (window.length > pruneSize) {
    window.splice(0, window.length - pruneSize);
  }
}
```

**Why Binary Search?**
- O(log n) insertion instead of O(n)
- Handles out-of-order data (if telemetry arrives late, it goes to correct position)
- Window always stays chronologically sorted

---

### Example: Multiple Telemetry POSTs

**POST 1 - Vehicle arrives:**
```json
// POST /api/v1/telemetry
{
  "vehicle_id": "1HGBH41JXMN109186",
  "timestamp": "2026-08-12T10:00:00Z",
  "speed_mph": 85
}
```
**Window after POST 1:**
```
[ { t: 10:00, speed: 85 } ]
```

---

**POST 2 - 1 minute later:**
```json
{
  "vehicle_id": "1HGBH41JXMN109186",
  "timestamp": "2026-08-12T10:01:00Z",
  "speed_mph": 88
}
```
**Window after POST 2:**
```
[ { t: 10:00, speed: 85 }, { t: 10:01, speed: 88 } ]
```

---

**POST 3 - Arrives OUT OF ORDER (data delay):**
```json
{
  "vehicle_id": "1HGBH41JXMN109186",
  "timestamp": "2026-08-12T09:59:00Z",
  "speed_mph": 82
}
```
**Window after POST 3 (insertSorted places it correctly):**
```
[ { t: 09:59, speed: 82 }, { t: 10:00, speed: 85 }, { t: 10:01, speed: 88 } ]
```
✓ Out-of-order data handled correctly!

---

**POST 4 - Speed drops:**
```json
{
  "vehicle_id": "1HGBH41JXMN109186",
  "timestamp": "2026-08-12T10:02:00Z",
  "speed_mph": 75
}
```
**Window after POST 4:**
```
[ { t: 09:59, speed: 82 }, { t: 10:00, speed: 85 }, { t: 10:01, speed: 88 }, { t: 10:02, speed: 75 } ]
```

---

## Rule Evaluation - Windowed vs Point-in-Time

### Point-in-Time (window_size = 1)

```javascript
evaluateRule(rule, telemetry, window) {
  const windowSize = rule.window_size || 1;
  
  if (windowSize > 1 && window.length >= windowSize) {
    // WINDOWED: Check ALL entries in window
    const windowSlice = window.slice(-windowSize);
    return windowSlice.every(entry => this.compare(entry[metric], operator, threshold));
  } else {
    // POINT-IN-TIME: Just check current telemetry
    return this.compare(currentValue, operator, threshold);
  }
}
```

### Example 1: Point-in-Time (window_size = 1)

**Rule:** speed > 80
**Telemetry:** speed_mph = 85

**Evaluation:** Just check `85 > 80` → **TRUE** (alert triggered)

---

### Example 2: Windowed Rule (window_size = 3)

**Rule:** speed > 80, window_size = 3
**Window contents:**
```
[ { speed: 82 }, { speed: 85 }, { speed: 88 } ]
```

**Evaluation:** `slice(-3)` returns all 3 entries
- 82 > 80? ✓
- 85 > 80? ✓
- 88 > 80? ✓

**Result:** ALL entries must pass → **TRUE** (alert triggered)

---

### Example 3: Windowed Rule - One Entry Fails

**Rule:** speed > 80, window_size = 3
**Window contents:**
```
[ { speed: 82 }, { speed: 75 }, { speed: 88 } ]
```

**Evaluation:**
- 82 > 80? ✓
- 75 > 80? ✗
- 88 > 80? ✓

**Result:** `every()` returns FALSE → **No alert**

This prevents false alerts from momentary dips.

---

## How to Test with Postman

### Setup Checklist

1. Start MongoDB
2. Start server: `npm start` (port 3000)
3. Create a rule (see next section)
4. Send multiple telemetry requests

---

### Step 1: Create a Rule

**POST** `http://localhost:3000/api/v1/rules`

```json
{
  "name": "High Speed Alert",
  "description": "Alerts when vehicle exceeds 80 mph",
  "metric": "speed_mph",
  "operator": "gt",
  "threshold": 80,
  "window_size": 3,
  "severity": "high",
  "alert_message_template": "{{rule_name}} triggered for {{vehicle_id}}: speed {{actual_value}} exceeds {{threshold}}",
  "enabled": true
}
```

Expected response:
```json
{
  "success": true,
  "message": "Rule created successfully",
  "rule": {
    "_id": "...",
    "name": "High Speed Alert",
    ...
  }
}
```

**Save the `_id`** for reference.

---

### Step 2: Send Telemetry - Sequence of Requests

Create a collection in Postman and add these requests:

#### Request 1 - First reading (triggers alert since window not full)
**POST** `http://localhost:3000/api/v1/telemetry`

```json
{
  "vehicle_id": "1HGBH41JXMN109186",
  "timestamp": "2026-08-12T10:00:00Z",
  "speed_mph": 85,
  "fuel_level_percent": 65,
  "engine_state": "running",
  "odometer_miles": 12345
}
```

**Expected:** Alert triggered (point-in-time check passes since speed > 80)

---

#### Request 2 - Second reading (still high speed)
**POST** `http://localhost:3000/api/v1/telemetry`

```json
{
  "vehicle_id": "1HGBH41JXMN109186",
  "timestamp": "2026-08-12T10:01:00Z",
  "speed_mph": 87,
  "fuel_level_percent": 64,
  "engine_state": "running",
  "odometer_miles": 12346
}
```

**Expected:** No new alert (cooldown active)

---

#### Request 3 - Third reading (high speed)
**POST** `http://localhost:3000/api/v1/telemetry`

```json
{
  "vehicle_id": "1HGBH41JXMN109186",
  "timestamp": "2026-08-12T10:02:00Z",
  "speed_mph": 90,
  "fuel_level_percent": 63,
  "engine_state": "running",
  "odometer_miles": 12347
}
```

**Expected:** No new alert (cooldown still active)

---

#### Request 4 - Out of order (before request 1)
**POST** `http://localhost:3000/api/v1/telemetry`

```json
{
  "vehicle_id": "1HGBH41JXMN109186",
  "timestamp": "2026-08-12T09:58:00Z",
  "speed_mph": 82,
  "fuel_level_percent": 67,
  "engine_state": "running",
  "odometer_miles": 12343
}
```

**Expected:** Data inserted at beginning of window (sorted correctly)

---

#### Request 5 - Different vehicle
**POST** `http://localhost:3000/api/v1/telemetry`

```json
{
  "vehicle_id": "2HGBH41JXMN109187",
  "timestamp": "2026-08-12T10:00:30Z",
  "speed_mph": 95,
  "fuel_level_percent": 55,
  "engine_state": "running",
  "odometer_miles": 54321
}
```

**Expected:** New window created for this vehicle. Alert triggered (separate cooldown)

---

#### Request 6 - After cooldown expires
Wait 6 minutes (default cooldown is 5 minutes), then send:

```json
{
  "vehicle_id": "1HGBH41JXMN109186",
  "timestamp": "2026-08-12T10:06:00Z",
  "speed_mph": 86,
  "fuel_level_percent": 60,
  "engine_state": "running",
  "odometer_miles": 12348
}
```

**Expected:** New alert triggered (cooldown expired)

---

### Step 3: Verify Alerts

**GET** `http://localhost:3000/api/v1/alerts`

Check that:
- Alerts are created for each triggered event
- Separate cooldowns for different vehicles
- Separate cooldowns for different rules

---

### Using Postman Collection Runner

To test the flow automatically:

1. Create a collection with all telemetry requests
2. Set delay between requests (e.g., 500ms)
3. Run the collection

```javascript
// Use Collection Runner with:
// - Save responses
// - Add delay between requests
// - Run multiple iterations to test cooldown
```

---

## Console Output - What to Watch

When you run the server, watch the console for:

```
[RuleEvaluator] Loaded 1 active rules
[RuleEvaluator] Max window size: 3
[TelemetryController] Processing telemetry for 1HGBH41JXMN109186: { speed: 85, fuel: 65, windowSize: 1 }
[RuleEvaluator] ✓ Rule "High Speed Alert" triggered for 1HGBH41JXMN109186
[AlertService] Alert created: High Speed Alert triggered for 1HGBH41JXMN109186...
[TelemetryController] Processing telemetry for 1HGBH41JXMN109186: { speed: 87, fuel: 64, windowSize: 2 }
[AlertService] Alert suppressed (cooldown): High Speed Alert for 1HGBH41JXMN109186
```

---

## Key Concepts Summary

| Concept | Description |
|---------|-------------|
| **Sliding Window** | In-memory array per vehicle, stores last N telemetry entries |
| **Binary Search Insert** | O(log n) insertion maintaining chronological order |
| **Out-of-Order Handling** | Late-arriving data placed correctly by timestamp |
| **Window Pruning** | Old entries removed when window exceeds `maxWindowSize * 2` |
| **Point-in-Time** | `window_size = 1` checks only current reading |
| **Windowed Rule** | `window_size > 1` checks ALL entries in window must pass |
| **Cooldown** | Prevents duplicate alerts for same rule+vehicle |
| **Per-Vehicle Windows** | Each VIN has its own independent window |

---

## Troubleshooting

| Issue | Cause | Solution |
|-------|-------|----------|
| No alerts triggered | Rule not enabled | Check `enabled: true` |
| Alerts not creating | Cooldown active | Wait 5+ minutes or restart server |
| Wrong window size | `maxWindowSize` not recalculated | Call `loadRules()` after creating rule |
| Out-of-order data | Network delay | Window sorts by timestamp automatically |