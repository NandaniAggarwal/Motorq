const alertService = require('../services/alertService');

class AlertController {

  async getAll(req, res) {
    try {
      const { status, vehicle_id, severity, rule_id, limit = 100, page = 1 } = req.query;

      const filters = {};
      if (status) filters.status = status;
      if (vehicle_id) filters.vehicle_id = vehicle_id;
      if (severity) filters.severity = severity;
      if (rule_id) filters.rule_id = rule_id;

      const alerts = await alertService.getAlerts(filters);

      // Apply pagination
      const skip = (parseInt(page) - 1) * parseInt(limit);
      const paginatedAlerts = alerts.slice(skip, skip + parseInt(limit));

      return res.status(200).json({
        total: alerts.length,
        page: parseInt(page),
        limit: parseInt(limit),
        total_pages: Math.ceil(alerts.length / parseInt(limit)),
        alerts: paginatedAlerts
      });

    } catch (error) {
      console.error('[AlertController] Error fetching alerts:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getById(req, res) {
    try {
      const { id } = req.params;
      const alerts = await alertService.getAlerts();

      const alert = alerts.find(a => a._id.toString() === id);

      if (!alert) {
        return res.status(404).json({ error: 'Alert not found' });
      }

      return res.status(200).json({ alert });

    } catch (error) {
      console.error('[AlertController] Error fetching alert:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  async acknowledge(req, res) {
    try {
      const { id } = req.params;
      const { acknowledged_by = 'system' } = req.body;

      const alerts = await alertService.getAlerts();
      const existingAlert = alerts.find(a => a._id.toString() === id);

      if (!existingAlert) {
        return res.status(404).json({ error: 'Alert not found' });
      }

      if (existingAlert.status === 'resolved') {
        return res.status(400).json({
          error: 'Cannot acknowledge a resolved alert'
        });
      }

      if (existingAlert.status === 'acknowledged') {
        return res.status(400).json({
          error: 'Alert is already acknowledged'
        });
      }

      const updatedAlert = await alertService.acknowledgeAlert(id, acknowledged_by);

      console.log(`[AlertController] Alert acknowledged: ${id} by ${acknowledged_by}`);

      return res.status(200).json({
        success: true,
        message: 'Alert acknowledged',
        alert: updatedAlert
      });

    } catch (error) {
      console.error('[AlertController] Error acknowledging alert:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  async resolve(req, res) {
    try {
      const { id } = req.params;
      const { resolved_by = 'system', notes = '' } = req.body;

      const alerts = await alertService.getAlerts();
      const existingAlert = alerts.find(a => a._id.toString() === id);

      if (!existingAlert) {
        return res.status(404).json({ error: 'Alert not found' });
      }

      if (existingAlert.status === 'resolved') {
        return res.status(400).json({
          error: 'Alert is already resolved'
        });
      }

      const updatedAlert = await alertService.resolveAlert(id, resolved_by, notes);

      console.log(`[AlertController] Alert resolved: ${id} by ${resolved_by}`);

      return res.status(200).json({
        success: true,
        message: 'Alert resolved',
        alert: updatedAlert
      });

    } catch (error) {
      console.error('[AlertController] Error resolving alert:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getStats(req, res) {
    try {
      const alerts = await alertService.getAlerts();

      const stats = {
        total: alerts.length,
        by_status: {
          triggered: alerts.filter(a => a.status === 'triggered').length,
          acknowledged: alerts.filter(a => a.status === 'acknowledged').length,
          resolved: alerts.filter(a => a.status === 'resolved').length
        },
        by_severity: {
          critical: alerts.filter(a => a.severity === 'critical').length,
          high: alerts.filter(a => a.severity === 'high').length,
          medium: alerts.filter(a => a.severity === 'medium').length,
          low: alerts.filter(a => a.severity === 'low').length
        }
      };

      return res.status(200).json({ stats });

    } catch (error) {
      console.error('[AlertController] Error fetching stats:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
}

module.exports = new AlertController();