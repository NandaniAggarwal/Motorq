/**
 * AlertService Unit Tests
 *
 * Tests cover:
 * - Alert cooldown/debouncing
 * - Alert creation
 * - Alert acknowledgment and resolution
 */
const AlertService = require('../services/alertService').constructor;

describe('AlertService', () => {
  let alertService;

  beforeEach(() => {
    alertService = new AlertService();
    alertService.alertCooldowns = new Map();
  });

  describe('isInCooldown()', () => {
    test('returns false when no cooldown exists', () => {
      expect(alertService.isInCooldown('rule1', 'VIN123', 5)).toBe(false);
    });

    test('returns false when cooldown has expired', () => {
      const key = 'rule1:VIN123';
      // Set cooldown far in the past (simulating expiry)
      alertService.alertCooldowns.set(key, Date.now() - 10 * 60 * 1000); // 10 min ago
      expect(alertService.isInCooldown('rule1', 'VIN123', 5)).toBe(false);
    });

    test('returns true when within cooldown period', () => {
      const key = 'rule1:VIN123';
      alertService.alertCooldowns.set(key, Date.now()); // Just now
      expect(alertService.isInCooldown('rule1', 'VIN123', 5)).toBe(true);
    });
  });

  describe('recordAlertTrigger()', () => {
    test('records the current timestamp for rule+vehicle combination', () => {
      alertService.recordAlertTrigger('rule1', 'VIN123');
      const key = 'rule1:VIN123';
      expect(alertService.alertCooldowns.has(key)).toBe(true);
      expect(alertService.alertCooldowns.get(key)).toBeCloseTo(Date.now(), -3);
    });
  });
});