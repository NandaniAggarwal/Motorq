const express = require('express');
const router = express.Router();
const alertController = require('../controllers/alertController');

// GET /api/v1/alerts - List alerts
router.get('/', alertController.getAll);

// GET /api/v1/alerts/stats - Get stats
router.get('/stats', alertController.getStats);

// GET /api/v1/alerts/:id - Get alert by ID
router.get('/:id', alertController.getById);

// PUT /api/v1/alerts/:id/acknowledge - Acknowledge alert
router.put('/:id/acknowledge', alertController.acknowledge);

// PUT /api/v1/alerts/:id/resolve - Resolve alert
router.put('/:id/resolve', alertController.resolve);

module.exports = router;