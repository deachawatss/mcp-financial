import path from 'path';
import fs from 'fs';

export interface ExchangeConfig {
  id: string;
  apiKey: string;
  secret: string;
  password: string;
  sandbox: boolean;
}

export interface GuardrailConfig {
  maxPositionPct: number;
  drawdownThresholdPct: number;
  approvalThresholdUsd: number;
}

export function loadExchangeConfig(): ExchangeConfig {
  return {
    id: process.env.EXCHANGE_ID || 'okx',
    apiKey: process.env.EXCHANGE_API_KEY || '',
    secret: process.env.EXCHANGE_SECRET || '',
    password: process.env.EXCHANGE_PASSWORD || '',
    sandbox: process.env.SANDBOX !== 'false',
  };
}

export function loadGuardrailConfig(): GuardrailConfig {
  return {
    maxPositionPct: Number(process.env.MAX_POSITION_PCT) || 10,
    drawdownThresholdPct: Number(process.env.DRAWDOWN_THRESHOLD_PCT) || 5,
    approvalThresholdUsd: Number(process.env.APPROVAL_THRESHOLD_USD) || 500,
  };
}

export const PROJECT_ROOT = path.dirname(path.dirname(import.meta.dir));
export const AUDIT_LOG_DIR = path.join(PROJECT_ROOT, 'audit-log');

export function ensureAuditDir(): void {
  if (!fs.existsSync(AUDIT_LOG_DIR)) {
    fs.mkdirSync(AUDIT_LOG_DIR, { recursive: true });
  }
}
