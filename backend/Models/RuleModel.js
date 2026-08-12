const mongoose = require('mongoose');

const ruleSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    default: ''
  },
  metric: {
    type: String,
    required: true,
    enum: ['speed_mph', 'fuel_level_percent', 'engine_state', 'odometer_miles']
  },
  operator: {
    type: String,
    required: true,
    enum: ['gt', 'lt', 'gte', 'lte', 'eq', 'ne']
  },
  threshold: {
    type: Number,
    required: true
  },
  window_size: {
    type: Number,
    default: 1,
    min: 1
  },
  // null = apply to all vehicles, specific VIN = apply only to that vehicle
  target_vehicle_id: {
    type: String,
    default: null
  },
  // Toggle rule on/off
  enabled: {
    type: Boolean,
    default: true
  },
  // Severity level for alert prioritization
  severity: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  },
  // Notification email template
  alert_message_template: {
    type: String,
    default: 'Alert: {{rule_name}} triggered for vehicle {{vehicle_id}}'
  },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now }
});

// Index for efficient rule lookup during evaluation
ruleSchema.index({ enabled: 1, target_vehicle_id: 1 });

const RuleModel = mongoose.model('Rule', ruleSchema);

module.exports = RuleModel;