import type { Exchange } from 'ccxt';
import ccxt from 'ccxt';
import { loadExchangeConfig } from './config/index';

let instance: Exchange | null = null;

function createExchange(): Exchange {
  const config = loadExchangeConfig();
  const Ctor = (ccxt as unknown as Record<string, new (opts: object) => Exchange>)[config.id];
  if (!Ctor) {
    throw new Error(`Unknown exchange: ${config.id}`);
  }
  const exchange = new Ctor({
    apiKey: config.apiKey,
    secret: config.secret,
    password: config.password,
  });
  if (config.sandbox) {
    exchange.setSandboxMode(true);
  }
  return exchange;
}

export function getExchange(): Exchange {
  if (!instance) {
    instance = createExchange();
  }
  return instance;
}
