import type { Exchange } from 'ccxt';

export interface ToolContext {
  exchange: Exchange;
  auditLog: (entry: AuditEntry) => void;
}

export interface AuditEntry {
  timestamp: string;
  agent: string;
  tool: string;
  params: Record<string, unknown>;
  guardsChecked: string[];
  guardsPassed: boolean;
  result: 'success' | 'blocked' | 'error';
  detail: string;
}

export interface GuardResult {
  passed: boolean;
  guard: string;
  reason: string;
}

export interface ToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}
