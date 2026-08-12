# Automated Data Ingestion - Options & Implementation

## Current Architecture (Manual)

```
Postman/API → POST /api/v1/telemetry → Your Server
```

This requires an external system to **push** data to you. The question is: **how does that external system get vehicle data?**

---

## Real-World Data Flow

In production, vehicle telemetry comes from:

```
┌─────────────┐     ┌─────────────────┐     ┌────────────────┐     ┌─────────────────┐
│   Vehicle   │────▶│  Telematics HW  │────▶│  Motorq Cloud  │────▶│ Your AlertEngine│
│   (GPS/IoT) │     │  (OBD-II device)│     │  (Data Hub)    │     │  (POST /telemetry)
└─────────────┘     └─────────────────┘     └────────────────┘     └─────────────────┘
```

### Sources of Automatic Data

| Source | Description | How it works |
|--------|-------------|--------------|
| **Motorq API** | Motorq provides direct API access to vehicle data | Poll Motorq API periodically |
| **Webhooks** | Motorq pushes data when events occur | Receive POST requests from Motorq |
| **MQTT Broker** | Subscribe to vehicle telemetry topics | Listen to MQTT streams |
| **Kafka/Message Queue** | Subscribe to telemetry topics | Consumer group pulls messages |
| **WebSocket** | Real-time bidirectional connection | Motorq pushes data over WebSocket |
| **S3/File Drop** | Motorq drops CSV/JSON files to S3 | Poller reads files and ingests |

---

## Option 1: Motorq Webhook Integration

### What is it?
Motorq pushes telemetry data to your server automatically when vehicles report.

### Setup Steps

**1. Expose a public endpoint:**
```javascript
// Add this route to your server.js or Routes
router.post('/webhook/telemetry', (req, res) => {
  const telemetry = req.body;
  ruleEvaluator.processTelemetry(telemetry);
  res.status(200).send('OK');
});
```

**2. Configure in Motorq:**
- Go to Motorq dashboard → Integrations → Webhooks
- Add webhook URL: `https://your-server.com/api/v1/webhook/telemetry`
- Select events: `vehicle.telemetry`, `vehicle.location`, etc.

**3. No code changes needed - just register the webhook!**

---

## Option 2: Motorq API Polling (Scheduled Fetch)

### What is it?
Your server periodically calls Motorq API to fetch latest telemetry.

### Implementation

**1. Add cron job or interval:**

```javascript
// services/motorqPoller.js (create this file)
const axios = require('axios');

class MotorqPoller {
  constructor() {
    this.apiUrl = process.env.MOTORQ_API_URL;
    this.apiKey = process.env.MOTORQ_API_KEY;
  }

  async poll() {
    try {
      // Fetch latest telemetry for all vehicles
      const response = await axios.get(`${this.apiUrl}/vehicles/telemetry`, {
        headers: { 'Authorization': `Bearer ${this.apiKey}` }
      });

      const vehicles = response.data.vehicles;
      
      for (const vehicle of vehicles) {
        await ruleEvaluator.processTelemetry(vehicle);
      }

      console.log(`[MotorqPoller] Polled ${vehicles.length} vehicles`);
    } catch (error) {
      console.error('[MotorqPoller] Polling failed:', error.message);
    }
  }

  start(intervalMinutes = 1) {
    console.log(`[MotorqPoller] Starting poll every ${intervalMinutes} minutes`);
    setInterval(() => this.poll(), intervalMinutes * 60 * 1000);
  }
}

module.exports = new MotorqPoller();
```

**2. Add to server.js:**
```javascript
const motorqPoller = require('./services/motorqPoller');

// Start polling (every 1 minute)
motorqPoller.start(1);
```

**3. Add environment variables:**
```env
MOTORQ_API_URL=https://api.motorq.io/v1
MOTORQ_API_KEY=your-api-key
```

---

## Option 3: MQTT Subscription

### What is it?
Subscribe to MQTT topic where vehicles publish telemetry.

### Implementation

**1. Install MQTT client:**
```bash
npm install mqtt
```

**2. Create MQTT listener:**
```javascript
// services/mqttListener.js
const mqtt = require('mqtt');

class MqttListener {
  constructor() {
    this.brokerUrl = process.env.MQTT_BROKER_URL;
    this.topic = process.env.MQTT_TOPIC || 'vehicles/telemetry/#';
  }

  connect() {
    const client = mqtt.connect(this.brokerUrl, {
      username: process.env.MQTT_USERNAME,
      password: process.env.MQTT_PASSWORD
    });

    client.on('connect', () => {
      console.log('[MqttListener] Connected to broker');
      client.subscribe(this.topic);
    });

    client.on('message', async (topic, message) => {
      try {
        const telemetry = JSON.parse(message.toString());
        await ruleEvaluator.processTelemetry(telemetry);
      } catch (error) {
        console.error('[MqttListener] Error processing message:', error);
      }
    });

    client.on('error', (error) => {
      console.error('[MqttListener] MQTT error:', error);
    });
  }
}

module.exports = new MqttListener();
```

**3. Start in server.js:**
```javascript
const mqttListener = require('./services/mqttListener');
mqttListener.connect();
```

---

## Option 4: Kafka Consumer

### What is it?
Subscribe to Kafka topic for vehicle telemetry stream.

### Implementation

```javascript
// services/kafkaConsumer.js
const { Kafka } = require('kafkajs');

class KafkaConsumer {
  constructor() {
    this.kafka = new Kafka({
      clientId: 'alert-engine',
      brokers: [process.env.KAFKA_BROKER]
    });
  }

  async start() {
    const consumer = this.kafka.consumer({ groupId: 'alert-engine-group' });
    
    await consumer.connect();
    await consumer.subscribe({ topic: 'vehicle-telemetry', fromBeginning: false });

    await consumer.run({
      eachMessage: async ({ topic, partition, message }) => {
        const telemetry = JSON.parse(message.value.toString());
        await ruleEvaluator.processTelemetry(telemetry);
      }
    });

    console.log('[KafkaConsumer] Started consuming topic: vehicle-telemetry');
  }
}

module.exports = new KafkaConsumer();
```

---

## Option 5: WebSocket Server (Motorq pushes to you)

### What is it?
Motorq establishes WebSocket connection and pushes data in real-time.

### Implementation

```javascript
// services/websocketServer.js
const WebSocket = require('ws');
const http = require('http');

class WebSocketServer {
  start(port = 8080) {
    const server = http.createServer();
    const wss = new WebSocket.Server({ server });

    wss.on('connection', (ws) => {
      console.log('[WebSocket] Client connected from Motorq');
      
      // Handle incoming messages from Motorq
      ws.on('message', async (data) => {
        try {
          const telemetry = JSON.parse(data);
          await ruleEvaluator.processTelemetry(telemetry);
        } catch (error) {
          console.error('[WebSocket] Error:', error);
        }
      });
    });

    server.listen(port, () => {
      console.log(`[WebSocket] Server listening on port ${port}`);
    });
  }
}

module.exports = new WebSocketServer();
```

Then register this WebSocket URL in Motorq dashboard.

---

## Option 6: S3 File Poller

### What is it?
Motorq drops telemetry data as files in S3. You poll S3 for new files.

### Implementation

```javascript
// services/s3Poller.js
const AWS = require('aws-sdk');

class S3Poller {
  constructor() {
    this.s3 = new AWS.S3({
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
    });
    this.bucket = process.env.S3_BUCKET_NAME;
    this.prefix = 'telemetry/';
  }

  async checkForNewFiles() {
    const params = {
      Bucket: this.bucket,
      Prefix: this.prefix
    };

    const data = await this.s3.listObjectsV2(params).promise();
    
    for (const file of data.Contents) {
      // Process file and delete after processing
      await this.processFile(file.Key);
    }
  }

  async processFile(key) {
    const data = await this.s3.getObject({
      Bucket: this.bucket,
      Key: key
    }).promise();

    const telemetryList = JSON.parse(data.Body.toString());
    
    for (const telemetry of telemetryList) {
      await ruleEvaluator.processTelemetry(telemetry);
    }

    // Delete processed file
    await this.s3.deleteObject({
      Bucket: this.bucket,
      Key: key
    }).promise();
  }
}

module.exports = new S3Poller();
```

---

## Quick Comparison

| Method | Real-time | Setup Complexity | Best For |
|--------|-----------|------------------|----------|
| **Webhook** | ⚡ Yes | ⭐ Low | Immediate notifications |
| **API Polling** | ⏱️ Near real-time | ⭐ Low | Simple integration |
| **MQTT** | ⚡ Yes | ⭐⭐ Medium | IoT/Vehicle data |
| **Kafka** | ⚡ Yes | ⭐⭐⭐ High | High volume streams |
| **WebSocket** | ⚡ Yes | ⭐⭐ Medium | Real-time dashboards |
| **S3 Poller** | ⏱️ Batch | ⭐⭐ Medium | Historical data |

---

## Recommended Approach for Motorq

### For Real-time Alerts:

**Option A - Webhook (Easiest):**
1. Keep your current `POST /api/v1/telemetry` endpoint
2. Ask Motorq to configure webhook pointing to your URL
3. Motorq automatically POSTs data when vehicles report

**Option B - Motorq API Polling (if webhook not available):**
1. Get Motorq API credentials
2. Create poller service (example provided above)
3. Poll every 30-60 seconds

### For Development/Demo:
Keep using Postman/curl for testing. The production setup would switch to one of the automated methods above.

---

## Environment Variables Needed

```env
# For API Polling
MOTORQ_API_URL=https://api.motorq.io/v1
MOTORQ_API_KEY=your-motoro-api-key

# For MQTT
MQTT_BROKER_URL=mqtt://broker.motorq.io:1883
MQTT_USERNAME=your-mqtt-username
MQTT_PASSWORD=your-mqtt-password
MQTT_TOPIC=vehicles/telemetry/+

# For Kafka
KAFKA_BROKER=kafka.motorq.io:9092

# For WebSocket
WEBSOCKET_PORT=8080

# For S3
AWS_ACCESS_KEY_ID=your-aws-key
AWS_SECRET_ACCESS_KEY=your-aws-secret
S3_BUCKET_NAME=motorq-telemetry-bucket
```

---

## Next Steps

1. **Contact Motorq** to understand which integration options they support
2. **Get API credentials** from Motorq dashboard
3. **Choose a method** based on your latency requirements
4. **Implement** the appropriate service
5. **Test** with the same Postman collection we created

Would you like me to implement any of these integration methods for you?