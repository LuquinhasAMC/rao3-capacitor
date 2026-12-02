// Modo anti-robôs (espelhado no CO3): quando o AO3 barra o fetch direto
// (Cloudflare por rede/IP), o domínio entra em "modo CF" por 24h e as
// requisições passam pela WebView real em vez do HTTP direto.
import { storage } from './storage';

const KEY = 'rao3.cfmode';
const DAY_MS = 24 * 60 * 60 * 1000;

/** Status HTTP que indicam bloqueio/desafio do Cloudflare. */
export const CF_STATUSES = [403, 418];

function readMap(): Record<string, number> {
  return storage.get<Record<string, number>>(KEY) ?? {};
}

export async function isCFMode(domain: string): Promise<boolean> {
  const map = readMap();
  const until = map[domain];
  if (!until) return false;
  if (Date.now() > until) {
    delete map[domain];
    storage.set(KEY, map);
    return false;
  }
  return true;
}

export async function enableCFMode(domain: string): Promise<void> {
  const map = readMap();
  map[domain] = Date.now() + DAY_MS;
  storage.set(KEY, map);
}

/** Detecta página de desafio Cloudflare no HTML retornado. */
export function isCFChallenge(html: string): boolean {
  return (
    html.includes('_cf_chl_opt') ||
    html.includes('cdn-cgi/challenge-platform') ||
    html.includes('challenges.cloudflare.com') ||
    html.includes('cf-challenge') ||
    html.includes('challenge-platform')
  );
}
