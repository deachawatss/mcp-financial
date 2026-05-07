import fs from 'fs';
import path from 'path';
import { AUDIT_LOG_DIR, ensureAuditDir } from '../config/index';
import type { AuditEntry } from '../types';

let dirEnsured = false;

export function createAuditLogger(): (entry: AuditEntry) => void {
  return (entry: AuditEntry) => {
    if (!dirEnsured) {
      ensureAuditDir();
      dirEnsured = true;
    }
    const date = new Date().toISOString().slice(0, 10);
    const file = path.join(AUDIT_LOG_DIR, `${date}.jsonl`);
    fs.appendFileSync(file, JSON.stringify(entry) + '\n', 'utf8');
  };
}
