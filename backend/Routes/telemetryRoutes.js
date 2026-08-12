const express = require('express');
const router = express.Router();
const telemetryController = require('../controllers/telemetryController');

// POST /api/v1/telemetry - Ingest telemetry
router.post('/', telemetryController.ingest);

module.exports = router;