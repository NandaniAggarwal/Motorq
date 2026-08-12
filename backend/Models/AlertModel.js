const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema({
  rule_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Rule',
    required: true
  },
  rule_name: {
    type: String,
    required: true
  },
  vehicle_id: {
    type: String,
    required: true
  },
  // Alert status lifecycle
  status: {
    type: String,
    enum: ['triggered', 'acknowledged', 'resolved'],
    default: 'triggered'
  },
  // Severity level from the rule
  severity: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  },
  // Telemetry payload that triggered the alert (snapshot)
  trigger_payload: {
    speed_mph: Number,
    fuel_level_percent: Number,
    engine_state: String,
    odometer_miles: Number,
    timestamp: Date
  },
  // The threshold value that was exceeded
  threshold_value: Number,
  // The actual value that triggered the alert
  actual_value: Number,
  // Human-readable alert message
  message: {
    type: String,
    required: true
  },
  // Email notification status
  notification_sent: {
    type: Boolean,
    default: false
  },
  notification_sent_at: Date,
  // Acknowledgement tracking
  acknowledged_at: Date,
  acknowledged_by: String,
  // Resolution tracking
  resolved_at: Date,
  resolved_by: String,
  resolution_notes: String,
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now }
});

alertSchema.index({ vehicle_id: 1, status: 1 });
alertSchema.index({ rule_id: 1, vehicle_id: 1 });
alertSchema.index({ created_at: -1 });
alertSchema.index({ status: 1, severity: 1 });

const AlertModel = mongoose.model('Alert', alertSchema);

module.exports = AlertModel;