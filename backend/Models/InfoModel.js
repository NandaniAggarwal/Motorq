const mongoose = require('mongoose');

const infoSchema = new mongoose.Schema({
  vehicle_id: String,
  timestamp: Date,
  speed_mph: Number,
  fuel_level_percent: Number,
  engine_state: String,
  odometer_miles: Number,
  created_at: { type: Date, default: Date.now }
}, {
  timeseries: {
    timeField: 'timestamp',
    metaField: 'vehicle_id',
    granularity: 'seconds'
  }
});

// Index for efficient queries by vehicle and time range
infoSchema.index({ vehicle_id: 1, timestamp: -1 });

const InfoModel = mongoose.model('Info', infoSchema);

module.exports = InfoModel;