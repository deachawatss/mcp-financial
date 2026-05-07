import { marketDataTools, handleMarketData } from './market-data.js';
import { portfolioTools, handlePortfolio } from './portfolio.js';
import { tradingTools, handleTrading } from './trading.js';
import type { ToolContext, ToolDef } from '../types.js';

export {
  marketDataTools, handleMarketData,
  portfolioTools, handlePortfolio,
  tradingTools, handleTrading,
};

export const allToolDefs: ToolDef[] = [
  ...marketDataTools,
  ...portfolioTools,
  ...tradingTools,
];

const marketDataNames = new Set(marketDataTools.map((t) => t.name));
const portfolioNames = new Set(portfolioTools.map((t) => t.name));

export async function routeToolCall(
  name: string,
  args: Record<string, unknown>,
  ctx: ToolContext,
) {
  if (marketDataNames.has(name)) return handleMarketData(name, args, ctx);
  if (portfolioNames.has(name)) return handlePortfolio(name, args, ctx);
  return handleTrading(name, args, ctx);
}
