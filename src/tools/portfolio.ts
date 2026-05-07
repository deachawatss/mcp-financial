import type { Position, Order, Trade } from 'ccxt';
import type { ToolContext, ToolDef } from '../types.js';

export const portfolioTools: ToolDef[] = [
  {
    name: 'fin_get_balance',
    description: 'Get account balance (non-zero assets only)',
    inputSchema: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'fin_get_positions',
    description: 'Get open positions (futures/margin); optional symbol filter',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string', description: 'Trading pair filter (e.g. BTC/USDT)' },
      },
      required: [],
    },
  },
  {
    name: 'fin_get_open_orders',
    description: 'Get open orders; optional symbol filter',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string', description: 'Trading pair filter (e.g. BTC/USDT)' },
      },
      required: [],
    },
  },
  {
    name: 'fin_get_trade_history',
    description: 'Get recent trades for a symbol',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string', description: 'Trading pair (e.g. BTC/USDT)' },
        limit: { type: 'number', description: 'Number of trades to return (default: 50)' },
      },
      required: ['symbol'],
    },
  },
  {
    name: 'fin_get_pnl',
    description: 'Calculate unrealized P&L summary across positions; optional symbol filter',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string', description: 'Trading pair filter (e.g. BTC/USDT)' },
      },
      required: [],
    },
  },
];

export async function handlePortfolio(
  name: string,
  args: Record<string, unknown>,
  ctx: ToolContext,
) {
  const { exchange, auditLog } = ctx;
  const baseEntry = {
    timestamp: new Date().toISOString(),
    agent: 'mcp-financial',
    tool: name,
    params: args,
    guardsChecked: [] as string[],
    guardsPassed: true,
  };

  if (name === 'fin_get_balance') {
    try {
      const balance = await exchange.fetchBalance();
      const filterNonZero = (obj: Record<string, number>) =>
        Object.fromEntries(Object.entries(obj).filter(([, v]) => v > 0));
      const result = {
        total: filterNonZero(balance.total as unknown as Record<string, number>),
        free: filterNonZero(balance.free as unknown as Record<string, number>),
        used: filterNonZero(balance.used as unknown as Record<string, number>),
      };
      auditLog({ ...baseEntry, result: 'success', detail: 'fetched account balance' });
      return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      auditLog({ ...baseEntry, result: 'error', detail: String(err) });
      return { content: [{ type: 'text' as const, text: `Error: ${err}` }], isError: true };
    }
  }

  if (name === 'fin_get_positions') {
    const symbol = args.symbol as string | undefined;
    try {
      if (!exchange.has['fetchPositions']) {
        const msg = `${exchange.id} does not support fetchPositions — this may be a spot-only exchange. Use a futures/margin account.`;
        auditLog({ ...baseEntry, result: 'error', detail: msg });
        return { content: [{ type: 'text' as const, text: msg }] };
      }
      const raw = await exchange.fetchPositions(symbol ? [symbol] : undefined);
      const result = raw.map((p: Position) => ({
        symbol: p.symbol,
        side: p.side,
        contracts: p.contracts,
        entryPrice: p.entryPrice,
        markPrice: p.markPrice,
        unrealizedPnl: p.unrealizedPnl,
        liquidationPrice: p.liquidationPrice,
        leverage: p.leverage,
      }));
      auditLog({ ...baseEntry, result: 'success', detail: `fetched ${result.length} positions` });
      return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      const detail = String(err);
      auditLog({ ...baseEntry, result: 'error', detail });
      if (detail.toLowerCase().includes('not supported') || detail.toLowerCase().includes('does not have')) {
        const msg = `${exchange.id} does not support fetchPositions — use a futures/margin account instead.`;
        return { content: [{ type: 'text' as const, text: msg }] };
      }
      return { content: [{ type: 'text' as const, text: `Error: ${err}` }], isError: true };
    }
  }

  if (name === 'fin_get_open_orders') {
    const symbol = args.symbol as string | undefined;
    try {
      const orders = await exchange.fetchOpenOrders(symbol);
      const result = orders.map((o: Order) => ({
        id: o.id,
        symbol: o.symbol,
        type: o.type,
        side: o.side,
        price: o.price,
        amount: o.amount,
        filled: o.filled,
        remaining: o.remaining,
        status: o.status,
        timestamp: o.timestamp,
      }));
      auditLog({ ...baseEntry, result: 'success', detail: `fetched ${result.length} open orders` });
      return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      auditLog({ ...baseEntry, result: 'error', detail: String(err) });
      return { content: [{ type: 'text' as const, text: `Error: ${err}` }], isError: true };
    }
  }

  if (name === 'fin_get_trade_history') {
    const symbol = args.symbol as string;
    const limit = (args.limit as number | undefined) ?? 50;
    try {
      const trades = await exchange.fetchMyTrades(symbol, undefined, limit);
      const result = trades.map((t: Trade) => ({
        id: t.id,
        symbol: t.symbol,
        side: t.side,
        price: t.price,
        amount: t.amount,
        cost: t.cost,
        fee: t.fee,
        timestamp: t.timestamp,
      }));
      auditLog({ ...baseEntry, result: 'success', detail: `fetched ${result.length} trades for ${symbol}` });
      return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      auditLog({ ...baseEntry, result: 'error', detail: String(err) });
      return { content: [{ type: 'text' as const, text: `Error: ${err}` }], isError: true };
    }
  }

  if (name === 'fin_get_pnl') {
    const symbol = args.symbol as string | undefined;
    try {
      if (!exchange.has['fetchPositions']) {
        // Spot-only: fall back to equity from balance
        const balance = await exchange.fetchBalance();
        const totalUsd = (balance.total as unknown as Record<string, number>)['USDT'] ?? 0;
        auditLog({ ...baseEntry, result: 'success', detail: 'no positions support; returned balance equity' });
        return {
          content: [{
            type: 'text' as const,
            text: JSON.stringify({ totalUnrealizedPnl: 0, positions: [], note: `Spot-only exchange — no open positions. Total USDT equity: ${totalUsd}` }, null, 2),
          }],
        };
      }

      const raw = await exchange.fetchPositions(symbol ? [symbol] : undefined);
      let totalUnrealizedPnl = 0;
      const positions = raw
        .filter((p: Position) => p.contracts && Number(p.contracts) !== 0)
        .map((p: Position) => {
          const pnl = p.unrealizedPnl ?? 0;
          const pnlPct =
            p.entryPrice && p.contracts && p.contractSize
              ? (pnl / (Number(p.entryPrice) * Number(p.contracts) * Number(p.contractSize))) * 100
              : null;
          totalUnrealizedPnl += pnl;
          return { symbol: p.symbol, pnl, pnlPct };
        });

      auditLog({ ...baseEntry, result: 'success', detail: `calculated pnl across ${positions.length} positions` });
      return {
        content: [{
          type: 'text' as const,
          text: JSON.stringify({ totalUnrealizedPnl, positions }, null, 2),
        }],
      };
    } catch (err) {
      auditLog({ ...baseEntry, result: 'error', detail: String(err) });
      return { content: [{ type: 'text' as const, text: `Error: ${err}` }], isError: true };
    }
  }

  return {
    content: [{ type: 'text' as const, text: `Unknown tool: ${name}` }],
    isError: true,
  };
}
