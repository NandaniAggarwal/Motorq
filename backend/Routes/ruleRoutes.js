const express = require('express');
const router = express.Router();
const ruleController = require('../controllers/ruleController');

// POST /api/v1/rules - Create rule
router.post('/', ruleController.create);

// GET /api/v1/rules - List rules
router.get('/', ruleController.getAll);

// GET /api/v1/rules/:id - Get rule by ID
router.get('/:id', ruleController.getById);

// PUT /api/v1/rules/:id - Update rule
router.put('/:id', ruleController.update);

// DELETE /api/v1/rules/:id - Delete rule
router.delete('/:id', ruleController.delete);

module.exports = router;