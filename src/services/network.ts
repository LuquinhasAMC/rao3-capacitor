// Fila + rate limiting OTW: 1 req / 1500ms, máx 10/min. Erros passageiros
// têm poucas tentativas curtas; bloqueio e falta de rede falham na hora.
import { fetchAo3Text } from './http';
import { cancelledError, isCancelError } from './cancel';
import { Ao3Error, isAo3Error } from './ao3Errors';

const MIN_DELAY_MS = 1500;
// Indisponibilidade do AO3 não deve prender a tela por um minuto: uma única
// nova tentativa curta já cobre oscilações passageiras.
const MAX_RETRIES_UNAVAILABLE = 1;
const MAX_RETRIES_RATE_LIMITED = 2;
const MAX_RETRIES_TIMEOUT = 1;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface RequestOpts {
  signal?: AbortSignal;
}

class RequestQueue {
  private queue: Array<() => Promise<void>> = [];
  private busy = false;
  private timestamps: number[] = [];
  private lastRun = 0;

  schedule<T>(fn: () => Promise<T>, opts?: RequestOpts): Promise<T> {
    const { signal } = opts ?? {};
    return new Promise<T>((resolve, reject) => {
      if (signal?.aborted) {
        reject(cancelledError());
        return;
      }
      let settled = false;
      const settle = (op: () => void) => {
        if (settled) return;
        settled = true;
        signal?.removeEventListener('abort', onAbort);
        op();
      };
      const onAbort = () => {
        const i = this.queue.indexOf(run);
        if (i >= 0) this.queue.splice(i, 1);
        settle(() => reject(cancelledError()));
      };
      const run = async (): Promise<void> => {
        if (signal?.aborted) {
          settle(() => reject(cancelledError()));
          return;
        }
        signal?.removeEventListener('abort', onAbort);
        try {
          const v = await fn();
          settle(() => resolve(v));
        } catch (e) {
          settle(() => reject(e));
        }
      };
      this.queue.push(run);
      signal?.addEventListener('abort', onAbort, { once: true });
      void this.pump();
    });
  }

  private async pump(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      while (this.queue.length > 0) {
        const now = Date.now();
        this.timestamps = this.timestamps.filter((t) => now - t < 60_000);
        if (this.timestamps.length >= 10) {
          const first = this.timestamps[0] ?? now;
          await sleep(Math.max(0, 60_000 - (now - first) + 50));
          continue;
        }
        const sinceLast = Date.now() - this.lastRun;
        if (sinceLast < MIN_DELAY_MS) await sleep(MIN_DELAY_MS - sinceLast);
        const job = this.queue.shift();
        this.lastRun = Date.now();
        this.timestamps.push(this.lastRun);
        await job?.();
      }
    } finally {
      this.busy = false;
    }
  }
}

export const requestQueue = new RequestQueue();

function statusOf(e: unknown): number | undefined {
  const s = (e as { status?: number; response?: { status?: number } })?.response?.status
    ?? (e as { status?: number })?.status;
  if (typeof s === 'number') return s;
  const m = /status code (\d{3})/i.exec(String((e as Error)?.message ?? ''));
  return m?.[1] ? parseInt(m[1], 10) : undefined;
}

export async function ao3GetText(path: string, opts?: RequestOpts): Promise<string> {
  const { signal } = opts ?? {};
  if (signal?.aborted) throw cancelledError();
  await requestQueue.schedule(async () => undefined, { signal });
  let attempt = 0;
  for (;;) {
    if (signal?.aborted) throw cancelledError();
    try {
      return await fetchAo3Text(path, { signal });
    } catch (e) {
      if (isCancelError(e)) throw e;
      let error = e;
      if (!isAo3Error(error)) {
        const status = statusOf(error);
        if (status !== undefined && status > 0) {
          const kind = status === 404 ? 'not_found'
            : status === 429 ? 'rate_limited'
              : status === 403 || status === 418 ? 'blocked'
                : status >= 500 ? 'unavailable'
                  : 'unknown';
          error = new Ao3Error(kind, error instanceof Error ? error.message : undefined, status);
        } else if (status === 0) {
          // Sem resposta HTTP: o plugin nativo sinaliza falha de rede com 0.
          error = new Ao3Error('offline', error instanceof Error ? error.message : undefined);
        }
      }
      const kind = isAo3Error(error) ? error.kind : 'unknown';
      const maxRetries =
        kind === 'unavailable' ? MAX_RETRIES_UNAVAILABLE
          : kind === 'rate_limited' ? MAX_RETRIES_RATE_LIMITED
            : kind === 'timeout' ? MAX_RETRIES_TIMEOUT
              : 0;
      if (attempt < maxRetries) {
        attempt += 1;
        // 429 espera mais porque o limite do AO3 é por janela de tempo.
        const base = kind === 'rate_limited' ? 3000 : 2500;
        await sleep(base * attempt);
        await requestQueue.schedule(async () => undefined, { signal });
        continue;
      }
      throw error;
    }
  }
}
