# Postman Collection - Motorq Telematics Alert Engine

## Base URL
```
http://localhost:3000/api/v1
```

---

## Rules API

### 1. Create Rule
- **Method:** `POST`
- **URL:** `/rules`
- **Body (JSON):**
```json
{
  "name": "High Speed Alert",
  "description": "Alerts when vehicle exceeds speed limit",
  "metric": "speed_mph",
  "operator": "gt",
  "threshold": 80,
  "window_size": 1,
  "severity": "high",
  "target_vehicle_id": null,
  "alert_message_template": "{{rule_name}} triggered for {{vehicle_id}}: speed {{actual_value}} exceeds {{threshold}}",
  "enabled": true
}
```

---

### 2. List All Rules
- **Method:** `GET`
- **URL:** `/rules`

---

### 3. Get Rule by ID
- **Method:** `GET`
- **URL:** `/rules/:id`

---

### 4. Update Rule
- **Method:** `PUT`
- **URL:** `/rules/:id`
- **Body (JSON):**
```json
{
  "threshold": 85,
  "enabled": true
}
```

---

### 5. Delete Rule
- **Method:** `DELETE`
- **URL:** `/rules/:id`

---

## Alerts API

### 6. List All Alerts
- **Method:** `GET`
- **URL:** `/alerts`

**Query Parameters (optional):**
- `status` - Filter by status (triggered, acknowledged, resolved)
- `vehicle_id` - Filter by vehicle
- `severity` - Filter by severity (low, medium, high, critical)
- `rule_id` - Filter by rule

**Example:** `GET /alerts?status=triggered&severity=high`

---

### 7. Get Alert Stats
- **Method:** `GET`
- **URL:** `/alerts/stats`

---

### 8. Get Alert by ID
- **Method:** `GET`
- **URL:** `/alerts/:id`

---

### 9. Acknowledge Alert
- **Method:** `PUT`
- **URL:** `/alerts/:id/acknowledge`
- **Body (JSON):**
```json
{
  "acknowledgedBy": "admin@fleet.com"
}
```

---

### 10. Resolve Alert
- **Method:** `PUT`
- **URL:** `/alerts/:id/resolve`
- **Body (JSON):**
```json
{
  "resolvedBy": "admin@fleet.com",
  "notes": "Driver减速，已恢复正常速度"
}
```

---

## Telemetry API

### 11. Ingest Telemetry
- **Method:** `POST`
- **URL:** `/telemetry`
- **Body (JSON):**
```json
{
  "vehicle_id": "VIN1234567890ABCDE",
  "timestamp": "2026-08-12T10:30:00Z",
  "speed_mph": 85.5,
  "fuel_level_percent": 65.2,
  "engine_state": "running",
  "odometer_miles": 45230.5
}
```

---

## Environment Variables (.env)

For Postman, you can set these as environment variables:

| Variable | Example Value |
|----------|---------------|
| `baseUrl` | `http://localhost:3000/api/v1` |
| `host` | `localhost` |
| `port` | `3000` |