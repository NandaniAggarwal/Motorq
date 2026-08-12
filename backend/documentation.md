I need you to build a complete, highly scalable backend for a "Telematics Alert Rule Engine" using Node.js, Express, and MongoDB. 
Incoming telemetry payload example:
{
  "vehicle_id": "VIN1234567890",
  "timestamp": "2026-08-03T10:45:00Z",
  "speed_mph": 65,
  "fuel_level_percent": 42,
  "engine_state": "ON",
  "odometer_miles": 12050
}

### 1. Core Logic 
1. MongoDB Time-Series Collection: Create an InfoModel utilizing MongoDB's native Time-Series collection optimized for high-volume writes
2. Dynamic Rule Engine: Create a RuleModel to store user-defined configurations
3. Asynchronous Alerts: When an alert triggers, fire a non-blocking background function (Nodemailer mock) to send emails. 

### 2. Required API Endpoints
- POST /api/v1/telemetry: Push to queue, return 200 OK synchronously.
- POST /api/v1/rules: Create a new dynamic rule.
- GET /api/v1/alerts: View all alerts.
- PUT /api/v1/alerts/:id/acknowledge: Update alert status to 'acknowledged'.
- PUT /api/v1/alerts/:id/resolve: Update alert status to 'resolved'.

### 3. Folder Structure (MVC)
Implement a clean MVC pattern:
- server.js (Setup Express, DB, and initialize Worker/Consumer)
- models/ (VehicleModel, InfoModel, RuleModel, AlertModel)
- routes/ (telemetryRoutes, alertRoutes, ruleRoutes)
- controllers/ (telemetryController, alertController, ruleController)
- services/ (queueService, alertService)

### 4. Output Deliverables
Provide the complete, production-ready Node.js code for all files mentioned above. Add extensive comments explaining the in-memory sliding window, out-of-order handling, and debo

### nandaniaggarwal0109_db_user
### sLONIQM6Kis9SjqV