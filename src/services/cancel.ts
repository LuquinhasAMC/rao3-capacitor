// Cancelamento cooperativo: telas fechadas com progresso em andamento não
// deixam processos acumulados — cada camada respeita AbortSignal.
export function cancelledError(): Error {
  const e = new Error('cancelled');
  e.name = 'CanceledError';
  return e;
}

export function isCancelError(e: unknown): boolean {
  if (typeof e === 'string') return /cancelled|canceled/i.test(e);
  if (!e || typeof e !== 'object') return false;
  if (e instanceof DOMException && e.name === 'AbortError') return true;
  const e2 = e as { name?: unknown; code?: unknown; message?: unknown };
  if (e2.name === 'CanceledError' || e2.name === 'AbortError') return true;
  if (e2.code === 'ERR_CANCELED') return true;
  return /cancelled|canceled/i.test(typeof e2.message === 'string' ? e2.message : '');
}

export function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw cancelledError();
}

/** Rejeita na hora se o sinal disparar (para engines sem abort próprio). */
export function raceSignal<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    promise.catch(() => undefined);
    return Promise.reject<T>(cancelledError());
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(cancelledError());
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (v) => {
        signal.removeEventListener('abort', onAbort);
        resolve(v);
      },
      (e) => {
        signal.removeEventListener('abort', onAbort);
        reject(e);
      },
    );
  });
}
