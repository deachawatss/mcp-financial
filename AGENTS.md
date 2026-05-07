# AGENTS.md — mcp-financial

## What This Is
Financial MCP server providing 13 tools (market data, portfolio, trading) via CCXT.
Registered globally in ~/.claude/.mcp.json — all Oracles see fin_* tools.

## Rules
- NEVER disable or bypass guardrails (position-limit, drawdown, approval-gate)
- NEVER hardcode API keys — they live in .env only
- NEVER console.log in tool handlers (breaks stdio transport)
- ALL trading tools must audit-log every call (success, blocked, error)
- Sandbox mode is ON by default — flip SANDBOX=false only with human approval

## Key Files
- src/tools/market-data.ts — 5 read-only market tools (no auth needed)
- src/tools/portfolio.ts — 5 account tools (auth required)
- src/tools/trading.ts — 3 trading tools with guardrails
- src/guards/ — fail-closed guard system
- src/audit/logger.ts — JSON-lines audit trail

## Testing
bun x tsc --noEmit    # typecheck
bun src/index.ts      # smoke test (should print to stderr)
