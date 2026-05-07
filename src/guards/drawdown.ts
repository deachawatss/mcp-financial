import type { GuardResult } from '../types.js';
import type { Exchange, Position } from 'ccxt';

export async function checkDrawdown(
  exchange: Exchange,
  thresholdPct: number,
): Promise<GuardResult> {
  const guard = 'drawdown-check';
  try {
    let positions: Position[];
    try {
      positions = await exchange.fetchPositions();
    } catch {
      return { passed: true, guard, reason: 'Spot-only exchange — no positions to check' };
    }

    if (!positions || positions.length === 0) {
      return { passed: true, guard, reason: 'No open positions — drawdown check passed' };
    }

    const totalUnrealizedPnl = positions.reduce(
      (sum: number, p) => sum + ((p.unrealizedPnl as number | null | undefined) ?? 0),
      0,
    );

    const balance = await exchange.fetchBalance();
    let totalEquity: number;
    if (balance.info?.totalEq !== undefined) {
      totalEquity = parseFloat(String(balance.info.totalEq));
    } else {
      const totals = balance.total as unknown as Record<string, number | undefined>;
      totalEquity = Object.values(totals).reduce((sum: number, v) => sum + (v ?? 0), 0);
    }

    if (totalEquity === 0) {
      return { passed: true, guard, reason: 'Zero equity — cannot calculate drawdown' };
    }

    const drawdownPct = (Math.abs(totalUnrealizedPnl) / totalEquity) * 100;

    if (drawdownPct > thresholdPct) {
      return {
        passed: false,
        guard,
        reason: `Drawdown ${drawdownPct.toFixed(2)}% exceeds threshold ${thresholdPct}% (unrealized PnL: $${totalUnrealizedPnl.toFixed(2)})`,
      };
    }
    return {
      passed: true,
      guard,
      reason: `Drawdown ${drawdownPct.toFixed(2)}% within threshold (${thresholdPct}%)`,
    };
  } catch (err) {
    return { passed: false, guard, reason: `Guard error: ${err}` };
  }
}
