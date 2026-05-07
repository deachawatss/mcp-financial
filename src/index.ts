import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { getExchange } from './exchange.js';
import { createAuditLogger } from './audit/logger.js';
import { allToolDefs, routeToolCall } from './tools/index.js';
import type { ToolContext } from './types.js';

class FinancialMCPServer {
  private server: Server;
  private ctx: ToolContext;

  constructor() {
    // Bun auto-loads .env from CWD — env vars are available in process.env before this runs
    const exchange = getExchange();
    const auditLog = createAuditLogger();
    this.ctx = { exchange, auditLog };

    this.server = new Server(
      { name: 'mcp-financial', version: '0.1.0' },
      { capabilities: { tools: {} } },
    );

    this.registerHandlers();
  }

  private registerHandlers(): void {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: allToolDefs,
    }));

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;
      return routeToolCall(name, args ?? {}, this.ctx);
    });
  }

  async start(): Promise<void> {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
  }
}

const srv = new FinancialMCPServer();
srv.start().catch((err) => {
  console.error('Fatal:', err);
  process.exit(1);
});
console.error('Financial MCP Server running on stdio');
