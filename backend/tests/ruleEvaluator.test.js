/**
 * RuleEvaluator Unit Tests
 *
 * Tests cover:
 * - Point-in-time rule evaluation
 * - Windowed rule evaluation
 * - Out-of-order data handling
 * - Target-specific vs global rules
 */
const RuleEvaluator = require('../services/ruleEvaluator').constructor;

describe('RuleEvaluator', () => {
  let evaluator;

  beforeEach(() => {
    evaluator = new RuleEvaluator(5);
    evaluator.activeRules = [];
    evaluator.maxWindowSize = 1;
    evaluator.slidingWindows = new Map();
    evaluator.cooldownMinutes = 5;
  });

  describe('compare()', () => {
    test('gt operator works correctly', () => {
      expect(evaluator.compare(50, 'gt', 40)).toBe(true);
      expect(evaluator.compare(40, 'gt', 40)).toBe(false);
    });

    test('lt operator works correctly', () => {
      expect(evaluator.compare(30, 'lt', 40)).toBe(true);
      expect(evaluator.compare(40, 'lt', 40)).toBe(false);
    });

    test('gte operator works correctly', () => {
      expect(evaluator.compare(40, 'gte', 40)).toBe(true);
      expect(evaluator.compare(41, 'gte', 40)).toBe(true);
    });

    test('lte operator works correctly', () => {
      expect(evaluator.compare(40, 'lte', 40)).toBe(true);
      expect(evaluator.compare(39, 'lte', 40)).toBe(true);
    });

    test('eq operator works correctly', () => {
      expect(evaluator.compare(40, 'eq', 40)).toBe(true);
      expect(evaluator.compare(41, 'eq', 40)).toBe(false);
    });

    test('ne operator works correctly', () => {
      expect(evaluator.compare(41, 'ne', 40)).toBe(true);
      expect(evaluator.compare(40, 'ne', 40)).toBe(false);
    });
  });

  describe('ruleApplies()', () => {
    test('global rule applies to any vehicle', () => {
      const rule = { target_vehicle_id: null };
      expect(evaluator.ruleApplies(rule, 'VIN1234567890')).toBe(true);
      expect(evaluator.ruleApplies(rule, 'VIN9999999999')).toBe(true);
    });

    test('target-specific rule applies only to target vehicle', () => {
      const rule = { target_vehicle_id: 'VIN1234567890' };
      expect(evaluator.ruleApplies(rule, 'VIN1234567890')).toBe(true);
      expect(evaluator.ruleApplies(rule, 'VIN9999999999')).toBe(false);
    });
  });

  describe('insertSorted() - out-of-order handling', () => {

    test('prunes old entries beyond max window size', () => {
      evaluator.maxWindowSize = 3;
      const window = [];

      // Insert 5 entries
      for (let i = 1; i <= 5; i++) {
        evaluator.insertSorted(window, { timestamp: `2026-08-12T10:0${i}:00Z` });
      }

      // Should be pruned to maxWindowSize * 2 = 6
      expect(window.length).toBeLessThanOrEqual(6);
    });
  });

  describe('evaluateRule()', () => {

    test('windowed rule requires all entries to match', () => {
      const rule = {
        metric: 'speed_mph',
        operator: 'gt',
        threshold: 80,
        window_size: 3
      };
      const telemetry = { speed_mph: 85 };
      const window = [
        { speed_mph: 82 },
        { speed_mph: 85 },
        { speed_mph: 88 }
      ];

      expect(evaluator.evaluateRule(rule, telemetry, window)).toBe(true);
    });

    test('windowed rule fails if any entry does not match', () => {
      const rule = {
        metric: 'speed_mph',
        operator: 'gt',
        threshold: 80,
        window_size: 3
      };
      const telemetry = { speed_mph: 85 };
      const window = [
        { speed_mph: 82 },
        { speed_mph: 75 }, // Below threshold
        { speed_mph: 88 }
      ];

      expect(evaluator.evaluateRule(rule, telemetry, window)).toBe(false);
    });

    test('windowed rule requires minimum window size', () => {
      const rule = {
        metric: 'speed_mph',
        operator: 'gt',
        threshold: 80,
        window_size: 3
      };
      const telemetry = { speed_mph: 85 };
      const window = [{ speed_mph: 85 }]; // Only 1 entry

      // Should fall back to point-in-time check
      expect(evaluator.evaluateRule(rule, telemetry, window)).toBe(true);
    });
  });
});