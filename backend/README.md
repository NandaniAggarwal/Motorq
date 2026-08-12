# Telematics Alert Rule Engine

A Node.js backend for real-time vehicle telemetry processing with configurable alert rules.

## Features

- **Real-time Processing**: In-memory sliding window evaluation for instant alerts
- **Windowed Rules**: Detect patterns over multiple telemetry pings
- **Alert Lifecycle**: Trigger → Acknowledge → Resolve workflow
- **Debouncing**: Configurable cooldown prevents alert spam

## Quick Start

### Prerequisites

- Node.js 18+
- MongoDB 5.0+ (with Time-Series support)

### Installation

```bash
npm install
```

### Configuration

Edit `.env` file:

```env
PORT=3000
MONGODB_URI=mongodb://localhost:27017/telematics
ALERT_COOLDOWN_MINUTES=5
```

### Run

```bash
npm start
```

## API Endpoints

### Telemetry

```bash
# Ingest telemetry
POST /api/v1/telemetry
{
  "vehicle_id": "VIN1234567890",
  "timestamp": "2026-08-03T10:45:00Z",
  "speed_mph": 65,
  "fuel_level_percent": 42,
  "engine_state": "ON",
  "odometer_miles": 12050
}

# Get vehicle telemetry history
GET /api/v1/telemetry/:vehicle_id?start_time=...&end_time=...&limit=100
```

### Rules

```bash
# Create rule
POST /api/v1/rules
{
  "name": "Speed Alert",
  "metric": "speed_mph",
  "operator": "gt",
  "threshold": 80,
  "window_size": 3,
  "target_vehicle_id": null,
  "severity": "high"
}

# List rules
GET /api/v1/rules?enabled=true&vehicle_id=...

# Update/Delete rule
PUT /api/v1/rules/:id
DELETE /api/v1/rules/:id
```

### Alerts

```bash
# List alerts
GET /api/v1/alerts?status=triggered&severity=high&vehicle_id=...

# Acknowledge/Resolve
PUT /api/v1/alerts/:id/acknowledge
PUT /api/v1/alerts/:id/resolve
```

## Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Vehicle   │────▶│  Express    │────▶│   MongoDB   │
│   Telemetry │     │  API        │     │  Time-Series│
└─────────────┘     └──────┬──────┘     └─────────────┘
                           │
                           ▼
                    ┌─────────────┐
                    │   Rule      │
                    │  Evaluator  │
                    └──────┬──────┘
                           │
                           ▼
                    ┌─────────────┐
                    │   Alert     │
                    │  Service    │
                    └─────────────┘
```

## Example Rule Configurations

### Instant Speed Alert
```json
{
  "name": "Excessive Speeding",
  "metric": "speed_mph",
  "operator": "gt",
  "threshold": 80,
  "window_size": 1
}
```

### Persistent Low Fuel
```json
{
  "name": "Low Fuel Warning",
  "metric": "fuel_level_percent",
  "operator": "lt",
  "threshold": 10,
  "window_size": 3
}
```

### Vehicle-Specific Rule
```json
{
  "name": "VIP Vehicle Speed Limit",
  "metric": "speed_mph",
  "operator": "gt",
  "threshold": 60,
  "target_vehicle_id": "VIN1234567890"
}
```

## Testing

```bash
npm test
```