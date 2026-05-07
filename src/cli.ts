#!/usr/bin/env bun
import { getExchange } from './exchange.js';
import { createAuditLogger } from './audit/logger.js';
import { routeToolCall, allToolDefs } from './tools/index.js';
import type { ToolContext } from './types.js';

const COMMAND_MAP: Record<string, string> = {
  price: 'fin_get_price',
  candles: 'fin_get_candles',
  orderbook: 'fin_get_orderbook',
  ticker: 'fin_get_ticker',
  markets: 'fin_get_markets',
  balance: 'fin_get_balance',
  positions: 'fin_get_positions',
  orders: 'fin_get_open_orders',
  trades: 'fin_get_trade_history',
  pnl: 'fin_get_pnl',
  place: 'fin_place_order',
  cancel: 'fin_cancel_order',
  close: 'fin_close_position',
};

const COMMAND_DESCRIPTIONS: Record<string, string> = {
  price:    'Get current bid/ask/last price for a symbol',
  candles:  'Get OHLCV candlestick data (timeframe, limit)',
  orderbook:'Get order book depth for a symbol',
  ticker:   'Get 24h ticker statistics for a symbol',
  markets:  'List available trading pairs (optional quote filter)',
  balance:  'Get account balances for all assets',
  positions:'Get open positions (optional symbol filter)',
  orders:   'Get open orders for a symbol',
  trades:   'Get recent trade history for a symbol',
  pnl:      'Get unrealised and realised PnL summary',
  place:    'Place a new order (symbol, side, amount; optional type/price)',
  cancel:   'Cancel an open order by orderId and symbol',
  close:    'Close an open position for a symbol',
};

function printHelp(): void {
  process.stdout.write('mcp-financial CLI\n\n');
  process.stdout.write('Usage: bun src/cli.ts <command> [args as JSON]\n\n');
  process.stdout.write('Commands:\n');
  for (const [cmd, desc] of Object.entries(COMMAND_DESCRIPTIONS)) {
    process.stdout.write(`  ${cmd.padEnd(12)} ${desc}\n`);
  }
  process.stdout.write('\nExamples:\n');
  process.stdout.write('  bun src/cli.ts price \'{"symbol":"BTC/USDT"}\'\n');
  process.stdout.write('  bun src/cli.ts candles \'{"symbol":"BTC/USDT","timeframe":"1h","limit":50}\'\n');
  process.stdout.write('  bun src/cli.ts markets \'{"quote":"USDT"}\'\n');
  process.stdout.write('  bun src/cli.ts balance \'{}\'\n');
  process.stdout.write('  bun src/cli.ts place \'{"symbol":"BTC/USDT","side":"buy","amount":0.01}\'\n');
  process.stdout.write('\nAvailable tool names:\n');
  for (const tool of allToolDefs) {
    process.stdout.write(`  ${tool.name.padEnd(28)} ${tool.description}\n`);
  }
}

async function main(): Promise<void> {
  const [command, argsJson] = process.argv.slice(2);

  if (!command || command === 'help' || command === '--help' || command === '-h') {
    printHelp();
    process.exit(0);
  }

  const toolName = COMMAND_MAP[command];
  if (!toolName) {
    process.stderr.write(`Error: unknown command "${command}"\n`);
    process.stderr.write(`Run "bun src/cli.ts help" to see available commands.\n`);
    process.exit(1);
  }

  let args: Record<string, unknown> = {};
  if (argsJson) {
    try {
      args = JSON.parse(argsJson) as Record<string, unknown>;
    } catch {
      process.stderr.write(`Error: args must be valid JSON, got: ${argsJson}\n`);
      process.exit(1);
    }
  }

  let ctx: ToolContext;
  try {
    const exchange = getExchange();
    const auditLog = createAuditLogger();
    ctx = { exchange, auditLog };
  } catch (err) {
    process.stderr.write(`Error initialising exchange: ${err}\n`);
    process.exit(1);
  }

  let result: Awaited<ReturnType<typeof routeToolCall>>;
  try {
    result = await routeToolCall(toolName, args, ctx);
  } catch (err) {
    process.stderr.write(`Error calling tool ${toolName}: ${err}\n`);
    process.exit(1);
  }

  const text = result.content?.[0]?.text ?? '';

  if (result.isError) {
    process.stderr.write(text + '\n');
    process.exit(1);
  }

  process.stdout.write(text + '\n');
  process.exit(0);
}

main().catch((err) => {
  process.stderr.write(`Fatal: ${err}\n`);
  process.exit(1);
});
