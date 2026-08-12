const RuleModel = require('../models/RuleModel');
const InfoModel = require('../models/InfoModel');
const alertService = require('./alertService');

class RuleEvaluator {
  constructor(cooldownMinutes = 5) {
   
    this.slidingWindows = new Map();

    // Track the maximum window size across all rules to bound memory
    this.maxWindowSize = 1;

    // Alert cooldown period in minutes
    this.cooldownMinutes = cooldownMinutes;

    // Cache active rules for faster evaluation
    this.activeRules = [];
  }

  async initialize() {
    await this.loadRules();
    console.log(`[RuleEvaluator] Loaded ${this.activeRules.length} active rules`);
    console.log(`[RuleEvaluator] Max window size: ${this.maxWindowSize}`);
  }

  async loadRules() {
    this.activeRules = await RuleModel.find({ enabled: true }).lean();
    this.maxWindowSize = Math.max(...this.activeRules.map(r => r.window_size || 1), 1);
  }

  getOrCreateWindow(vehicleId) {
    if (!this.slidingWindows.has(vehicleId)) {
      this.slidingWindows.set(vehicleId, []);
    }
    return this.slidingWindows.get(vehicleId);
  }

  insertSorted(window, telemetry) {
    const insertTimestamp = new Date(telemetry.timestamp).getTime();

    // Find the insertion point using binary search
    let left = 0;
    let right = window.length;

    while (left < right) {
      const mid = Math.floor((left + right) / 2);
      const midTimestamp = new Date(window[mid].timestamp).getTime();

      if (insertTimestamp <= midTimestamp) {
        right = mid;
      } else {
        left = mid + 1;
      }
    }

    window.splice(left, 0, telemetry);
    const pruneSize = this.maxWindowSize * 2;
    if (window.length > pruneSize) {
      window.splice(0, window.length - pruneSize);
    }
  }

  evaluateRule(rule, telemetry, window) {
    const metric = rule.metric;
    const operator = rule.operator;
    const threshold = rule.threshold;
    const windowSize = rule.window_size || 1;

    const currentValue = telemetry[metric];

    // For windowed rules, evaluate over the last N pings
    if (windowSize > 1 && window.length >= windowSize) {
      // Get the last N entries from the window
      const windowSlice = window.slice(-windowSize);

      // All entries in the window must satisfy the condition
      return windowSlice.every(entry => this.compare(entry[metric], operator, threshold));
    } else {
      // Point-in-time check
      return this.compare(currentValue, operator, threshold);
    }
  }

  compare(value, operator, threshold) {
    switch (operator) {
      case 'gt': return value > threshold;
      case 'lt': return value < threshold;
      case 'gte': return value >= threshold;
      case 'lte': return value <= threshold;
      case 'eq': return value === threshold;
      case 'ne': return value !== threshold;
      default: return false;
    }
  }

  ruleApplies(rule, vehicleId) {
    return rule.target_vehicle_id === null || rule.target_vehicle_id === vehicleId;
  }

  async processTelemetry(telemetry) {
    const vehicleId = telemetry.vehicle_id;
    const timestamp = telemetry.timestamp || new Date();

    await this.persistTelemetry(telemetry);

    const window = this.getOrCreateWindow(vehicleId);
    this.insertSorted(window, { ...telemetry, timestamp });

    console.log(`[RuleEvaluator] Processing telemetry for ${vehicleId}:`, {
      speed: telemetry.speed_mph,
      fuel: telemetry.fuel_level_percent,
      windowSize: window.length
    });

    // 3. Evaluate all applicable rules
    const applicableRules = this.activeRules.filter(rule => this.ruleApplies(rule, vehicleId));
    for (const rule of applicableRules) {
      try {
        const conditionMet = this.evaluateRule(rule, telemetry, window);

        if (conditionMet) {
          console.log(`[RuleEvaluator] ✓ Rule "${rule.name}" triggered for ${vehicleId}`);

          // Get the actual value for the alert
          const actualValue = telemetry[rule.metric];

          // Create alert (with cooldown check inside)
          await alertService.createAlert(rule, telemetry, actualValue, this.cooldownMinutes);
        }
      } catch (error) {
        console.error(`[RuleEvaluator] Error evaluating rule "${rule.name}":`, error);
      }
    }
  }

  async persistTelemetry(telemetry) {
    try {
      const infoEntry = new InfoModel({
        vehicle_id: telemetry.vehicle_id,
        timestamp: new Date(telemetry.timestamp),
        speed_mph: telemetry.speed_mph,
        fuel_level_percent: telemetry.fuel_level_percent,
        engine_state: telemetry.engine_state,
        odometer_miles: telemetry.odometer_miles
      });

      await infoEntry.save();
    } catch (error) {
      console.error('[RuleEvaluator] Failed to persist telemetry:', error);
    }
  }

  getStats() {
    const vehicleCount = this.slidingWindows.size;
    const windowSizes = Array.from(this.slidingWindows.values()).map(w => w.length);

    return {
      vehiclesTracked: vehicleCount,
      maxWindowSize: this.maxWindowSize,
      activeRules: this.activeRules.length,
      avgWindowSize: windowSizes.length > 0
        ? (windowSizes.reduce((a, b) => a + b, 0) / windowSizes.length).toFixed(2)
        : 0
    };
  }
}

const evaluator= new RuleEvaluator();
module.exports = evaluator;
