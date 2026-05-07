import type { OHLCV, Market, MarketInterface } from 'ccxt';
import type { ToolContext, ToolDef } from '../types.js';

export const marketDataTools: ToolDef[] = [
  {
    name: 'fin_get_price',
    description: 'Get current price for a trading pair',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string', description: 'Trading pair (e.g. BTC/USDT)' },
      },
      required: ['symbol'],
    },
  },
  {
    name: 'fin_get_candles',
    description: 'Get OHLCV candlestick data for a trading pair',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string', description: 'Trading pair (e.g. BTC/USDT)' },
        timeframe: { type: 'string', description: 'Candlestick timeframe (default: 1h)' },
        limit: { type: 'number', description: 'Number of candles to return (default: 100)' },
      },
      required: ['symbol'],
    },
  },
  {
    name: 'fin_get_orderbook',
    description: 'Get order book depth for a trading pair',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string', description: 'Trading pair (e.g. BTC/USDT)' },
        limit: { type: 'number', description: 'Order book depth (default: 20)' },
      },
      required: ['symbol'],
    },
  },
  {
    name: 'fin_get_ticker',
    description: 'Get 24h ticker statistics for a trading pair',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string', description: 'Trading pair (e.g. BTC/USDT)' },
      },
      required: ['symbol'],
    },
  },
  {
    name: 'fin_get_markets',
    description: 'List available trading pairs, optionally filtered by quote currency',
    inputSchema: {
      type: 'object',
      properties: {
        quote: { type: 'string', description: 'Quote currency filter (e.g. USDT)' },
      },
      required: [],
    },
  },
];

export async function handleMarketData(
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

  if (name === 'fin_get_price') {
    const symbol = args.symbol as string;
    try {
      const ticker = await exchange.fetchTicker(symbol);
      const result = {
        symbol: ticker.symbol,
        bid: ticker.bid,
        ask: ticker.ask,
        last: ticker.last,
        volume: ticker.baseVolume,
        timestamp: ticker.timestamp,
      };
      auditLog({ ...baseEntry, result: 'success', detail: `fetched price for ${symbol}` });
      return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      auditLog({ ...baseEntry, result: 'error', detail: String(err) });
      return { content: [{ type: 'text' as const, text: `Error: ${err}` }], isError: true };
    }
  }

  if (name === 'fin_get_candles') {
    const symbol = args.symbol as string;
    const timeframe = (args.timeframe as string | undefined) ?? '1h';
    const limit = (args.limit as number | undefined) ?? 100;
    try {
      const ohlcv = (await exchange.fetchOHLCV(symbol, timeframe, undefined, limit)) as OHLCV[];
      const result = ohlcv.map(([timestamp, open, high, low, close, volume]: OHLCV) => ({
        timestamp,
        open,
        high,
        low,
        close,
        volume,
      }));
      auditLog({ ...baseEntry, result: 'success', detail: `fetched ${result.length} candles for ${symbol}` });
      return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      auditLog({ ...baseEntry, result: 'error', detail: String(err) });
      return { content: [{ type: 'text' as const, text: `Error: ${err}` }], isError: true };
    }
  }

  if (name === 'fin_get_orderbook') {
    const symbol = args.symbol as string;
    const limit = (args.limit as number | undefined) ?? 20;
    try {
      const book = await exchange.fetchOrderBook(symbol, limit);
      const result = {
        bids: book.bids as [number, number][],
        asks: book.asks as [number, number][],
        timestamp: book.timestamp,
      };
      auditLog({ ...baseEntry, result: 'success', detail: `fetched order book for ${symbol}` });
      return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      auditLog({ ...baseEntry, result: 'error', detail: String(err) });
      return { content: [{ type: 'text' as const, text: `Error: ${err}` }], isError: true };
    }
  }

  if (name === 'fin_get_ticker') {
    const symbol = args.symbol as string;
    try {
      const ticker = await exchange.fetchTicker(symbol);
      const result = {
        symbol: ticker.symbol,
        high: ticker.high,
        low: ticker.low,
        open: ticker.open,
        close: ticker.close,
        volume: ticker.baseVolume,
        change: ticker.change,
        percentage: ticker.percentage,
        vwap: ticker.vwap,
        timestamp: ticker.timestamp,
      };
      auditLog({ ...baseEntry, result: 'success', detail: `fetched 24h ticker for ${symbol}` });
      return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      auditLog({ ...baseEntry, result: 'error', detail: String(err) });
      return { content: [{ type: 'text' as const, text: `Error: ${err}` }], isError: true };
    }
  }

  if (name === 'fin_get_markets') {
    const quote = args.quote as string | undefined;
    try {
      const markets = await exchange.loadMarkets();
      const all = (Object.values(markets) as Market[]).filter((m): m is MarketInterface => m !== undefined);
      const entries = quote
        ? all.filter((m) => m.quote === quote.toUpperCase())
        : all;
      const result = entries.map((m) => ({
        symbol: m.symbol,
        base: m.base,
        quote: m.quote,
        active: m.active,
        type: m.type,
      }));
      auditLog({ ...baseEntry, result: 'success', detail: `listed ${result.length} markets` });
      return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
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
