import type { GuardResult } from '../types.js';

export function checkApprovalGate(orderValueUsd: number, thresholdUsd: number): GuardResult {
  const guard = 'approval-gate';
  if (orderValueUsd > thresholdUsd) {
    return {
      passed: false,
      guard,
      reason: `Order value $${orderValueUsd.toFixed(2)} exceeds approval threshold $${thresholdUsd.toFixed(2)}. Human approval required.`,
    };
  }
  return {
    passed: true,
    guard,
    reason: `Order value $${orderValueUsd.toFixed(2)} below approval threshold ($${thresholdUsd.toFixed(2)})`,
  };
}
