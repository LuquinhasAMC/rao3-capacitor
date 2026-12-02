// Camada HTTP ciente da plataforma (esquema inspirado no CO3):
// - Caminho direto primeiro: plugin HTTP nativo (sem CORS) ou axios via
//   proxy Vite no navegador de desenvolvimento;
// - bloqueio anti-robôs (challenge no HTML ou status 403/418) entra em "modo
//   CF" por 24h e passa a usar a WebView real (fingerprint, JS e cookies);
// - indisponibilidade (5xx), limite de requisições (429), timeout e falta de
//   rede são erros distintos, sem ativar o modo CF.
import axios from 'axios';
import { Capacitor } from '@capacitor/core';
import { AO3_URL } from '../constants/ao3';
import { enableCFMode, isCFChallenge, isCFMode } from './cloudflare';
import { WebViewUnavailableError, webviewFetch } from './webviewFetch';
import { cancelledError, isCancelError, raceSignal, throwIfAborted } from './cancel';
import { Ao3Error, isAo3Error, type Ao3ErrorKind } from './ao3Errors';

const AO3_DOMAIN = 'archiveofourown.org';
const DIRECT_TIMEOUT_MS = 25000;

export function isNative(): boolean {
  try { return Capacitor.isNativePlatform(); } catch { return false; }
}

/** Erro de bloqueio anti-robôs (mantido como nome específico do fluxo CF). */
export class CfBlockedError extends Ao3Error {
  constructor(message?: string, status?: number) {
    super('blocked', message, status);
    this.name = 'CfBlockedError';
  }
}

function errorKindForStatus(status: number): Ao3ErrorKind {
  if (status === 404) return 'not_found';
  if (status === 429) return 'rate_limited';
  if (status === 401 || status === 403 || status === 418) return 'blocked';
  if (status >= 500) return 'unavailable';
  return 'unknown';
}

function toCfError(e: unknown): Ao3Error {
  if (isAo3Error(e)) return e;
  const msg = e instanceof Error ? e.message : String(e ?? '');
  if (/timeout/i.test(msg)) return new Ao3Error('timeout', msg);
  return new Ao3Error('blocked', msg);
}

interface CordovaHttp {
  get: (
    url: string,
    params: Record<string, string>,
    headers: Record<string, string>,
    ok: (res: { status: number; data: string }) => void,
    err: (e: { status: number; error: string }) => void,
  ) => void;
}
function cordovaHttp(): CordovaHttp | null {
  try {
    const w = window as unknown as { cordova?: { plugin?: { http?: CordovaHttp } } };
    return w.cordova?.plugin?.http ?? null;
  } catch { return null; }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timeout of ${ms}ms exceeded`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function nativeDirect(url: string, signal?: AbortSignal): Promise<string> {
  const plugin = cordovaHttp();
  if (!plugin) throw new Error('HTTP nativo indisponível neste aparelho');
  throwIfAborted(signal);
  // O plugin Cordova não tem abort: em cancelamento, rejeita na hora (a
  // chamada nativa termina sozinha em segundo plano, sem efeito colateral).
  return raceSignal(
    new Promise<string>((resolve, reject) => {
      plugin.get(url, {}, { Accept: 'text/html' },
        (res) => {
          if (res.status >= 200 && res.status < 300) resolve(String(res.data));
          else {
            const err = new Error(`Request failed with status code ${res.status}`);
            (err as unknown as { status?: number }).status = res.status;
            reject(err);
          }
        },
        (e) => {
          const err = new Error(e?.error || `Request failed with status code ${e?.status ?? 0}`);
          (err as unknown as { status?: number }).status = e?.status;
          reject(err);
        });
    }),
    signal,
  );
}

const webClient = axios.create({ timeout: 20000, headers: { Accept: 'text/html' } });

function statusOf(e: unknown): number | undefined {
  const s = (e as { status?: number; response?: { status?: number } })?.response?.status
    ?? (e as { status?: number })?.status;
  return typeof s === 'number' ? s : undefined;
}

function isTimeout(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e ?? '');
  const code = (e as { code?: string })?.code;
  return /timeout/i.test(msg) || code === 'ECONNABORTED' || code === 'ETIMEDOUT';
}

async function cfFallback(url: string, signal?: AbortSignal): Promise<string> {
  throwIfAborted(signal);
  await enableCFMode(AO3_DOMAIN);
  try {
    return await webviewFetch(url, undefined, { signal });
  } catch (e) {
    if (e instanceof WebViewUnavailableError) throw new CfBlockedError();
    throw toCfError(e);
  }
}

export interface FetchOpts {
  signal?: AbortSignal;
}

export async function fetchAo3Text(path: string, opts?: FetchOpts): Promise<string> {
  const { signal } = opts ?? {};
  throwIfAborted(signal);
  const url = `${AO3_URL}${path}`;

  // Domínio em modo CF: direto na WebView, sem insistir no HTTP bloqueado.
  if (await isCFMode(AO3_DOMAIN)) {
    try {
      return await webviewFetch(url, undefined, { signal });
    } catch (e) {
      if (e instanceof WebViewUnavailableError) throw new CfBlockedError();
      throw toCfError(e);
    }
  }

  let html: string;
  try {
    html = isNative()
      ? await withTimeout(nativeDirect(url, signal), DIRECT_TIMEOUT_MS)
      : (await webClient.get<string>(`/ao3${path}`, { signal })).data;
  } catch (e) {
    if (isCancelError(e)) throw cancelledError();
    if (isAo3Error(e)) throw e;
    const st = statusOf(e);
    if (st !== undefined && st >= 100) {
      // Bloqueio anti-robôs: tenta a WebView real (cookies + JS do desafio).
      if (st === 403 || st === 418) return cfFallback(url, signal);
      throw new Ao3Error(errorKindForStatus(st), undefined, st);
    }
    if (isTimeout(e)) {
      // Timeout é lentidão do AO3/rede, não bloqueio: não liga o modo CF.
      throw new Ao3Error('timeout', e instanceof Error ? e.message : undefined);
    }
    const msg = e instanceof Error ? e.message : String(e ?? '');
    const code = (e as { code?: string })?.code;
    if (
      /network error|network request failed|failed to fetch|err_internet|enotfound|econnrefused/i.test(msg) ||
      code === 'ERR_NETWORK'
    ) {
      throw new Ao3Error('offline', msg);
    }
    if (/ssl|handshake|certificate|bad gateway|service unavailable/i.test(msg)) {
      throw new Ao3Error('unavailable', msg);
    }
    // Status 0: o plugin nativo não recebeu resposta HTTP. Sem internet no
    // aparelho isso é falta de conexão; com internet, quem não respondeu foi
    // o AO3 — e a mensagem precisa dizer "AO3 fora do ar", não "sem conexão".
    if (st === 0) {
      const online = typeof navigator === 'undefined' || navigator.onLine !== false;
      throw new Ao3Error(online ? 'unavailable' : 'offline', msg || undefined);
    }
    throw new Ao3Error('unknown', msg);
  }

  // Desafio entregue com 200: também vai para a WebView.
  if (isCFChallenge(html)) {
    return cfFallback(url, signal);
  }
  return html;
}
