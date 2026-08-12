/**
 * RuleController - Handles rule CRUD operations
 *
 * POST /api/v1/rules - Create a new dynamic rule
 * GET /api/v1/rules - List all rules
 * GET /api/v1/rules/:id - Get a specific rule
 * PUT /api/v1/rules/:id - Update a rule
 * DELETE /api/v1/rules/:id - Delete a rule
 */
const RuleModel = require('../models/RuleModel');
const ruleEvaluator = require('../services/ruleEvaluator');

class RuleController {
  
  async create(req, res) {
    try {
      const ruleData = req.body;

      if (!ruleData.name || !ruleData.metric || !ruleData.operator || ruleData.threshold === undefined) {
        return res.status(400).json({
          error: 'Missing required fields',
          required: ['name', 'metric', 'operator', 'threshold']
        });
      }

      const allowedMetrics = ['speed_mph', 'fuel_level_percent', 'engine_state', 'odometer_miles'];
      if (!allowedMetrics.includes(ruleData.metric)) {
        return res.status(400).json({
          error: 'Invalid metric',
          allowed: allowedMetrics
        });
      }

      const allowedOperators = ['gt', 'lt', 'gte', 'lte', 'eq', 'ne'];
      if (!allowedOperators.includes(ruleData.operator)) {
        return res.status(400).json({
          error: 'Invalid operator',
          allowed: allowedOperators
        });
      }

      if (ruleData.window_size && (ruleData.window_size < 1 || !Number.isInteger(ruleData.window_size))) {
        return res.status(400).json({
          error: 'window_size must be a positive integer'
        });
      }

      // Create the rule
      const rule = new RuleModel(ruleData);
      await rule.save();

      // Reload rules in the evaluator to pick up changes
      await ruleEvaluator.loadRules();

      console.log(`[RuleController] Rule created: ${rule.name} (${rule._id})`);

      return res.status(201).json({
        success: true,
        message: 'Rule created successfully',
        rule
      });

    } catch (error) {
      console.error('[RuleController] Error creating rule:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Get all rules with optional filtering
   *
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getAll(req, res) {
    try {
      const { enabled, vehicle_id } = req.query;

      const query = {};
      if (enabled !== undefined) query.enabled = enabled === 'true';
      if (vehicle_id) {
        // Match rules that apply to this vehicle (global or specific)
        query.$or = [
          { target_vehicle_id: null },
          { target_vehicle_id: vehicle_id }
        ];
      }

      const rules = await RuleModel.find(query).sort({ created_at: -1 }).lean();

      return res.status(200).json({
        count: rules.length,
        rules
      });

    } catch (error) {
      console.error('[RuleController] Error fetching rules:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Get a specific rule by ID
   *
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async getById(req, res) {
    try {
      const { id } = req.params;
      const rule = await RuleModel.findById(id).lean();

      if (!rule) {
        return res.status(404).json({ error: 'Rule not found' });
      }

      return res.status(200).json({ rule });

    } catch (error) {
      console.error('[RuleController] Error fetching rule:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Update a rule
   *
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async update(req, res) {
    try {
      const { id } = req.params;
      const updates = req.body;

      // Prevent updating certain fields
      delete updates._id;
      delete updates.created_at;

      // Add updated timestamp
      updates.updated_at = new Date();

      const rule = await RuleModel.findByIdAndUpdate(
        id,
        updates,
        { new: true }
      );

      if (!rule) {
        return res.status(404).json({ error: 'Rule not found' });
      }

      // Reload rules in the evaluator
      await ruleEvaluator.loadRules();

      console.log(`[RuleController] Rule updated: ${rule.name} (${rule._id})`);

      return res.status(200).json({
        success: true,
        message: 'Rule updated successfully',
        rule
      });

    } catch (error) {
      console.error('[RuleController] Error updating rule:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Delete a rule
   *
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  async delete(req, res) {
    try {
      const { id } = req.params;
      const rule = await RuleModel.findByIdAndDelete(id);

      if (!rule) {
        return res.status(404).json({ error: 'Rule not found' });
      }

      // Reload rules in the evaluator
      await ruleEvaluator.loadRules();

      console.log(`[RuleController] Rule deleted: ${rule.name} (${id})`);

      return res.status(200).json({
        success: true,
        message: 'Rule deleted successfully'
      });

    } catch (error) {
      console.error('[RuleController] Error deleting rule:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
}

module.exports = new RuleController();