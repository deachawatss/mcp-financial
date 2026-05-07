import { checkPositionLimit } from './position-limit.js';
import { checkDrawdown } from './drawdown.js';
import { checkApprovalGate } from './approval-gate.js';
import { loadGuardrailConfig } from '../config/index.js';
import type { GuardResult } from '../types.js';
import type { Exchange } from 'ccxt';

export async function runAllGuards(
  exchange: Exchange,
  symbol: string,
  amount: number,
  orderValueUsd: number,
): Promise<{ passed: boolean; results: GuardResult[] }> {
  const config = loadGuardrailConfig();

  const settled = await Promise.allSettled([
    checkPositionLimit(exchange, symbol, amount, config.maxPositionPct),
    checkDrawdown(exchange, config.drawdownThresholdPct),
    Promise.resolve(checkApprovalGate(orderValueUsd, config.approvalThresholdUsd)),
  ]);

  const results: GuardResult[] = settled.map((g) => {
    if (g.status === 'fulfilled') return g.value;
    return { passed: false, guard: 'unknown', reason: `Guard threw: ${g.reason}` };
  });

  return { passed: results.every((r) => r.passed), results };
}
