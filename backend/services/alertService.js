const AlertModel = require('../models/AlertModel');

class AlertService {
  constructor() {
    this.alertCooldowns = new Map();
  }

  isInCooldown(ruleId, vehicleId, cooldownMinutes) {
    const key = `${ruleId}:${vehicleId}`;
    const lastTriggered = this.alertCooldowns.get(key);

    if (!lastTriggered) return false;

    const now = Date.now();
    const cooldownMs = cooldownMinutes * 60 * 1000;
    return (now - lastTriggered) < cooldownMs;
  }

  recordAlertTrigger(ruleId, vehicleId) {
    const key = `${ruleId}:${vehicleId}`;
    this.alertCooldowns.set(key, Date.now());
  }

  async createAlert(rule, vehicleData, actualValue, cooldownMinutes) {
    // Check cooldown before creating alert
    if (this.isInCooldown(rule._id.toString(), vehicleData.vehicle_id, cooldownMinutes)) {
      console.log(`[AlertService] Alert suppressed (cooldown): ${rule.name} for ${vehicleData.vehicle_id}`);
      return null;
    }

    // Generate alert message from template
    const message = rule.alert_message_template
      .replace('{{rule_name}}', rule.name)
      .replace('{{vehicle_id}}', vehicleData.vehicle_id)
      .replace('{{actual_value}}', actualValue.toString())
      .replace('{{threshold}}', rule.threshold.toString());

    // Create alert document
    const alert = new AlertModel({
      rule_id: rule._id,
      rule_name: rule.name,
      vehicle_id: vehicleData.vehicle_id,
      status: 'triggered',
      severity: rule.severity,
      trigger_payload: {
        speed_mph: vehicleData.speed_mph,
        fuel_level_percent: vehicleData.fuel_level_percent,
        engine_state: vehicleData.engine_state,
        odometer_miles: vehicleData.odometer_miles,
        timestamp: vehicleData.timestamp
      },
      threshold_value: rule.threshold,
      actual_value: actualValue,
      message
    });

    await alert.save();

    // Record cooldown to prevent duplicate alerts
    this.recordAlertTrigger(rule._id.toString(), vehicleData.vehicle_id);

    // Fire async email notification (non-blocking)
    this.sendEmailNotification(alert);

    console.log(`[AlertService] Alert created: ${alert.message}`);
    return alert;
  }

  sendEmailNotification(alert) {
    setImmediate(async () => {
      try {
        // Mock email sending - in production, integrate with Nodemailer
        console.log(`[AlertService] 📧 Sending email notification:`);
        console.log(`  To: fleet-operators@motorq.io`);
        console.log(`  Subject: [${alert.severity.toUpperCase()}] ${alert.rule_name}`);
        console.log(`  Body: ${alert.message}`);

        // Simulate email sending delay
        await new Promise(resolve => setTimeout(resolve, 100));

        // Update notification status
        alert.notification_sent = true;
        alert.notification_sent_at = new Date();
        await alert.save();

        console.log(`[AlertService] Email notification sent successfully`);
      } catch (error) {
        console.error('[AlertService] Failed to send email notification:', error);
      }
    });
  }

  async getAlerts(filters = {}) {
    const query = {};

    if (filters.status) query.status = filters.status;
    if (filters.vehicle_id) query.vehicle_id = filters.vehicle_id;
    if (filters.severity) query.severity = filters.severity;
    if (filters.rule_id) query.rule_id = filters.rule_id;

    return AlertModel.find(query).sort({ created_at: -1 }).exec();
  }

  async acknowledgeAlert(alertId, acknowledgedBy) {
    return AlertModel.findByIdAndUpdate(
      alertId,
      {
        status: 'acknowledged',
        acknowledged_at: new Date(),
        acknowledged_by: acknowledgedBy,
        updated_at: new Date()
      },
      { new: true }
    );
  }

  async resolveAlert(alertId, resolvedBy, notes = '') {
    return AlertModel.findByIdAndUpdate(
      alertId,
      {
        status: 'resolved',
        resolved_at: new Date(),
        resolved_by: resolvedBy,
        resolution_notes: notes,
        updated_at: new Date()
      },
      { new: true }
    );
  }
}

module.exports = new AlertService();