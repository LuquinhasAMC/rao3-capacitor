import { Capacitor, registerPlugin } from '@capacitor/core';
import { raceSignal, throwIfAborted } from './cancel';

export interface Ao3WebViewPlugin {
  fetch(options: { url: string; timeoutMs?: number }): Promise<{ html: string }>;
  cancel(): Promise<void>;
}

const Ao3WebView = registerPlugin<Ao3WebViewPlugin>('Ao3WebView');

export class WebViewUnavailableError extends Error {
  constructor() {
    super('webview-unavailable');
    this.name = 'WebViewUnavailableError';
  }
}

/** Busca a URL numa WebView real (só existe no nativo). */
export async function webviewFetch(
  url: string,
  timeoutMs = 45000,
  opts?: { signal?: AbortSignal },
): Promise<string> {
  if (!Capacitor.isNativePlatform()) throw new WebViewUnavailableError();
  const { signal } = opts ?? {};
  throwIfAborted(signal);
  try {
    const { html } = await raceSignal(Ao3WebView.fetch({ url, timeoutMs }), signal);
    return html;
  } catch (e) {
    // Ao abortar, manda a WebView parar também (não deixa página carregando).
    if (signal?.aborted) {
      try {
        await Ao3WebView.cancel();
      } catch { /* segue */ }
    }
    throw e;
  }
}
