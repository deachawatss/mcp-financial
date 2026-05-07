import type { GuardResult } from '../types.js';
import type { Exchange } from 'ccxt';

export async function checkPositionLimit(
  exchange: Exchange,
  symbol: string,
  amount: number,
  maxPct: number,
): Promise<GuardResult> {
  const guard = 'position-limit';
  try {
    const balance = await exchange.fetchBalance();
    let totalBalance: number;
    if (balance.info?.totalEq !== undefined) {
      totalBalance = parseFloat(String(balance.info.totalEq));
    } else {
      const totals = balance.total as unknown as Record<string, number | undefined>;
      totalBalance = Object.values(totals).reduce((sum: number, v) => sum + (v ?? 0), 0);
    }

    const ticker = await exchange.fetchTicker(symbol);
    const price = (ticker.last ?? ticker.bid ?? ticker.ask ?? 0) as number;
    const orderValue = amount * price;
    const maxAllowed = (totalBalance * maxPct) / 100;

    if (orderValue > maxAllowed) {
      return {
        passed: false,
        guard,
        reason: `Order value $${orderValue.toFixed(2)} exceeds position limit (${maxPct}% of $${totalBalance.toFixed(2)} = $${maxAllowed.toFixed(2)})`,
      };
    }
    return {
      passed: true,
      guard,
      reason: `Order value $${orderValue.toFixed(2)} within limit (max $${maxAllowed.toFixed(2)})`,
    };
  } catch (err) {
    return { passed: false, guard, reason: `Guard error: ${err}` };
  }
}
