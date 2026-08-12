const InfoModel = require('../models/InfoModel');
const RuleModel = require('../models/RuleModel');
const alertService = require('../services/alertService');

class TelemetryController {
  constructor() {
    this.activeRules = [];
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

  async loadRules() {
    this.activeRules = await RuleModel.find({ enabled: true }).lean();
  }

  async ingest(req, res) {
    try {
      const telemetry = req.body;

      if (!telemetry.vehicle_id || !telemetry.timestamp) {
        return res.status(400).json({
          error: 'Missing required fields',
          required: ['vehicle_id', 'timestamp']
        });
      }

      if (telemetry.vehicle_id.length !== 17) {
        return res.status(400).json({
          error: 'Invalid vehicle_id format. Expected 17-character VIN'
        });
      }

      const timestamp = new Date(telemetry.timestamp);
      if (isNaN(timestamp.getTime())) {
        return res.status(400).json({
          error: 'Invalid timestamp format. Expected ISO 8601 format'
        });
      }

      // Persist telemetry to DB
      const infoEntry = new InfoModel({
        vehicle_id: telemetry.vehicle_id,
        timestamp: new Date(telemetry.timestamp),
        speed_mph: telemetry.speed_mph,
        fuel_level_percent: telemetry.fuel_level_percent,
        engine_state: telemetry.engine_state,
        odometer_miles: telemetry.odometer_miles
      });
      await infoEntry.save();

      // Evaluate rules (point-in-time check only)
      for (const rule of this.activeRules) {
        const isTargeted = !rule.target_vehicle_id || rule.target_vehicle_id === telemetry.vehicle_id;
        if (isTargeted) {
          const currentValue = telemetry[rule.metric];
          if (this.compare(currentValue, rule.operator, rule.threshold)) {
            await alertService.createAlert(rule, telemetry, currentValue, 5);
          }
        }
      }

      return res.status(200).json({
        success: true,
        message: 'Telemetry processed successfully',
        vehicle_id: telemetry.vehicle_id,
        processed_at: new Date().toISOString()
      });

    } catch (error) {
      console.error('[TelemetryController] Error ingesting telemetry:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
}

module.exports = new TelemetryController();