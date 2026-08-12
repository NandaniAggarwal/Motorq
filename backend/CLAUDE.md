# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Telematics Alert Rule Engine - A Node.js backend for processing vehicle telemetry data and triggering alerts based on user-defined rules.

## Commands

```bash
npm install          # Install dependencies
npm start            # Start the server
npm run dev          # Start with nodemon for development
npm test             # Run tests with coverage
```

## Architecture

### Direct Processing
- **API Server**: Express app receives telemetry, processes rules directly, stores in MongoDB
- Synchronous processing with immediate response

### Core Components

1. **RuleEvaluator** (`services/ruleEvaluator.js`): The core processing engine
   - Maintains in-memory sliding windows per vehicle (Map<vehicleId, Telemetry[]>)
   - Handles out-of-order data via binary-search sorted insertion by payload timestamp
   - Evaluates both point-in-time and windowed rules
   - Bounded memory: keeps only last `maxWindowSize * 2` entries per vehicle

2. **AlertService** (`services/alertService.js`): Alert lifecycle management
   - In-memory cooldown tracking prevents alert spam
   - Async email notifications (non-blocking)

### API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/v1/telemetry | Ingest telemetry |
| GET | /api/v1/telemetry/:vehicle_id | Get vehicle telemetry history |
| POST | /api/v1/rules | Create alert rule |
| GET | /api/v1/rules | List all rules |
| GET | /api/v1/rules/:id | Get specific rule |
| PUT | /api/v1/rules/:id | Update rule |
| DELETE | /api/v1/rules/:id | Delete rule |
| GET | /api/v1/alerts | List alerts |
| PUT | /api/v1/alerts/:id/acknowledge | Acknowledge alert |
| PUT | /api/v1/alerts/:id/resolve | Resolve alert |

### Rule Configuration

```json
{
  "name": "Speed Alert",
  "metric": "speed_mph",
  "operator": "gt",
  "threshold": 80,
  "window_size": 3,
  "target_vehicle_id": null,
  "severity": "high"
}
```

- `metric`: speed_mph, fuel_level_percent, engine_state, odometer_miles
- `operator`: gt, lt, gte, lte, eq, ne
- `window_size`: 1 = instant check, >1 = requires N consecutive matches
- `target_vehicle_id`: null = all vehicles, VIN = specific vehicle

### Edge Cases Handled

1. **Out-of-order telemetry**: Sliding window sorts by `payload.timestamp`, not receipt time
2. **Alert debouncing**: In-memory cooldown prevents spam (configurable via ALERT_COOLDOWN_MINUTES)
3. **Target-specific vs global rules**: `target_vehicle_id: null` applies to all vehicles
4. **Simple vs windowed rules**: `window_size: 1` for instant, >1 for temporal patterns