# mcp-financial

Financial tools for Oracle fleet — market data, portfolio, trading with guardrails via CCXT.

## Usage

### As CLI (recommended — zero context cost)
```bash
bun src/cli.ts price '{"symbol":"BTC/USDT"}'
bun src/cli.ts candles '{"symbol":"BTC/USDT","timeframe":"1h"}'
bun src/cli.ts markets '{"quote":"USDT"}'
bun src/cli.ts help
```

### As MCP Server (always-on, higher context cost)
```bash
./start-mcp.sh  # stdio transport
```

Add to `~/.claude/.mcp.json`:
```json
"mcp-financial": {
  "command": "/path/to/mcp-financial/start-mcp.sh",
  "args": []
}
```

## Tools (13)

| Command | Tool | Auth | Guarded |
|---------|------|------|---------|
| price | fin_get_price | No | No |
| candles | fin_get_candles | No | No |
| orderbook | fin_get_orderbook | No | No |
| ticker | fin_get_ticker | No | No |
| markets | fin_get_markets | No | No |
| balance | fin_get_balance | Yes | No |
| positions | fin_get_positions | Yes | No |
| orders | fin_get_open_orders | Yes | No |
| trades | fin_get_trade_history | Yes | No |
| pnl | fin_get_pnl | Yes | No |
| place | fin_place_order | Yes | Yes |
| cancel | fin_cancel_order | Yes | No |
| close | fin_close_position | Yes | Yes |

## Guardrails (fail-closed)
- Position limit (MAX_POSITION_PCT, default 10%)
- Drawdown circuit breaker (DRAWDOWN_THRESHOLD_PCT, default 5%)
- Approval gate (APPROVAL_THRESHOLD_USD, default $500)

## Config
Copy `.env.example` to `.env` and fill in exchange API keys.
SANDBOX=true by default — no real money until you change it.
