import { runAllGuards } from '../guards/index.js';
import { checkDrawdown } from '../guards/drawdown.js';
import { loadGuardrailConfig } from '../config/index.js';
import type { ToolContext, ToolDef } from '../types.js';

export const tradingTools: ToolDef[] = [
  {
    name: 'fin_place_order',
    description: '[GUARDED] Place a trade order. Runs position-limit, drawdown, and approval-gate checks before executing. Blocked orders return all guard failure reasons.',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string', description: 'Trading pair (e.g. BTC/USDT)' },
        side: { type: 'string', enum: ['buy', 'sell'], description: 'Order side' },
        type: { type: 'string', enum: ['market', 'limit'], description: 'Order type (default: market)' },
        amount: { type: 'number', description: 'Amount to trade in base currency' },
        price: { type: 'number', description: 'Limit price (required for limit orders)' },
      },
      required: ['symbol', 'side', 'amount'],
    },
  },
  {
    name: 'fin_cancel_order',
    description: 'Cancel an open order by ID.',
    inputSchema: {
      type: 'object',
      properties: {
        orderId: { type: 'string', description: 'Order ID to cancel' },
        symbol: { type: 'string', description: 'Trading pair (e.g. BTC/USDT)' },
      },
      required: ['orderId', 'symbol'],
    },
  },
  {
    name: 'fin_close_position',
    description: '[GUARDED] Close an open position for a symbol. Runs drawdown check before executing.',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string', description: 'Trading pair to close position for (e.g. BTC/USDT)' },
      },
      required: ['symbol'],
    },
  },
];

export async function handleTrading(
  name: string,
  args: Record<string, unknown>,
  ctx: ToolContext,
) {
  const { exchange, auditLog } = ctx;
  const isSandbox = !!((exchange as unknown) as Record<string, unknown>).sandbox;
  const sandboxTag = isSandbox ? ' [SANDBOX]' : '';

  if (name === 'fin_place_order') {
    const symbol = args.symbol as string;
    const side = args.side as 'buy' | 'sell';
    const type = (args.type as string | undefined) ?? 'market';
    const amount = args.amount as number;
    const price = args.price as number | undefined;

    const baseEntry = {
      timestamp: new Date().toISOString(),
      agent: 'mcp-financial',
      tool: name,
      params: args,
    };

    let orderValueUsd: number;
    try {
      if (type === 'limit' && price !== undefined) {
        orderValueUsd = amount * price;
      } else {
        const ticker = await exchange.fetchTicker(symbol);
        orderValueUsd = amount * ((ticker.last ?? ticker.bid ?? ticker.ask ?? 0) as number);
      }
    } catch (err) {
      auditLog({ ...baseEntry, guardsChecked: [], guardsPassed: false, result: 'error', detail: `Failed to fetch price: ${err}` });
      return { content: [{ type: 'text' as const, text: `Error: ${err}` }], isError: true };
    }

    const { passed, results } = await runAllGuards(exchange, symbol, amount, orderValueUsd);
    const guardsChecked = results.map((r) => r.guard);

    if (!passed) {
      const reasons = results
        .filter((r) => !r.passed)
        .map((r) => `[${r.guard}] ${r.reason}`)
        .join('\n');
      auditLog({ ...baseEntry, guardsChecked, guardsPassed: false, result: 'blocked', detail: reasons });
      return {
        content: [{
          type: 'text' as const,
          text: `Order BLOCKED by guardrails:\n${reasons}\n\nAll guard results:\n${JSON.stringify(results, null, 2)}`,
        }],
        isError: true,
      };
    }

    try {
      const order = await exchange.createOrder(symbol, type, side, amount, price);
      const result = {
        orderId: order.id,
        symbol: order.symbol,
        side: order.side,
        type: order.type,
        amount: order.amount,
        price: order.price,
        status: order.status,
        guards: results,
        ...(isSandbox ? { sandbox: true } : {}),
      };
      auditLog({ ...baseEntry, guardsChecked, guardsPassed: true, result: 'success', detail: `Order placed: ${order.id}${sandboxTag}` });
      return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      auditLog({ ...baseEntry, guardsChecked, guardsPassed: true, result: 'error', detail: String(err) });
      return { content: [{ type: 'text' as const, text: `Error: ${err}` }], isError: true };
    }
  }

  if (name === 'fin_cancel_order') {
    const orderId = args.orderId as string;
    const symbol = args.symbol as string;
    const baseEntry = {
      timestamp: new Date().toISOString(),
      agent: 'mcp-financial',
      tool: name,
      params: args,
      guardsChecked: [] as string[],
      guardsPassed: true,
    };
    try {
      await exchange.cancelOrder(orderId, symbol);
      auditLog({ ...baseEntry, result: 'success', detail: `Cancelled order ${orderId}` });
      return {
        content: [{ type: 'text' as const, text: JSON.stringify({ orderId, status: 'cancelled' }, null, 2) }],
      };
    } catch (err) {
      auditLog({ ...baseEntry, result: 'error', detail: String(err) });
      return { content: [{ type: 'text' as const, text: `Error: ${err}` }], isError: true };
    }
  }

  if (name === 'fin_close_position') {
    const symbol = args.symbol as string;
    const config = loadGuardrailConfig();
    const baseEntry = {
      timestamp: new Date().toISOString(),
      agent: 'mcp-financial',
      tool: name,
      params: args,
    };

    const drawdownResult = await checkDrawdown(exchange, config.drawdownThresholdPct);
    const guardsChecked = [drawdownResult.guard];

    if (!drawdownResult.passed) {
      auditLog({ ...baseEntry, guardsChecked, guardsPassed: false, result: 'blocked', detail: drawdownResult.reason });
      return {
        content: [{ type: 'text' as const, text: `Close BLOCKED by drawdown guard: ${drawdownResult.reason}` }],
        isError: true,
      };
    }

    try {
      const positions = await exchange.fetchPositions([symbol]);
      const position = positions.find(
        (p) => p.symbol === symbol && Math.abs((p.contracts as number | null | undefined) ?? 0) > 0,
      );

      if (!position) {
        auditLog({ ...baseEntry, guardsChecked, guardsPassed: true, result: 'error', detail: `No open position for ${symbol}` });
        return {
          content: [{ type: 'text' as const, text: `No open position found for ${symbol}` }],
          isError: true,
        };
      }

      const closeSide = position.side === 'long' ? 'sell' : 'buy';
      const closeAmount = Math.abs((position.contracts as number) ?? 0);
      const order = await exchange.createOrder(symbol, 'market', closeSide, closeAmount, undefined, { reduceOnly: true });

      const result = {
        symbol,
        closedSide: position.side,
        amount: closeAmount,
        orderId: order.id,
        ...(isSandbox ? { sandbox: true } : {}),
      };
      auditLog({ ...baseEntry, guardsChecked, guardsPassed: true, result: 'success', detail: `Closed position: ${order.id}${sandboxTag}` });
      return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      auditLog({ ...baseEntry, guardsChecked, guardsPassed: true, result: 'error', detail: String(err) });
      return { content: [{ type: 'text' as const, text: `Error: ${err}` }], isError: true };
    }
  }

  return { content: [{ type: 'text' as const, text: `Unknown tool: ${name}` }], isError: true };
}
