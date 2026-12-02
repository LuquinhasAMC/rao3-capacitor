import i18n from '../i18n';
import type { Ao3ErrorKind } from '../services/ao3Errors';
import { ao3ErrorKind } from '../services/ao3Errors';

/** Classifica qualquer erro (inclusive erros antigos sem tipo) para a UI. */
export function errorKind(e: unknown): Ao3ErrorKind {
  const typed = ao3ErrorKind(e);
  if (typed) return typed;

  const msg = e instanceof Error ? e.message : String(e ?? '');
  const low = msg.toLowerCase();
  if (low.includes('cancel')) return 'unknown';
  if (
    low.includes('network error') ||
    low.includes('network request failed') ||
    low.includes('failed to fetch') ||
    low.includes('err_internet') ||
    low.includes('enotfound') ||
    low.includes('econnrefused') ||
    low.includes('offline')
  ) {
    return 'offline';
  }
  if (low.includes('timeout') || low.includes('timed out')) return 'timeout';
  if (low.includes('429') || low.includes('too many')) return 'rate_limited';
  if (low.includes('404') || low.includes('not found')) return 'not_found';
  if (
    low.includes('403') ||
    low.includes('418') ||
    low.includes('anti-rob') ||
    low.includes('challenge') ||
    low.includes('otw')
  ) {
    return 'blocked';
  }
  if (
    low.includes('525') ||
    low.includes('ssl handshake') ||
    low.includes('bad gateway') ||
    low.includes('service unavailable') ||
    low.includes('gateway timeout') ||
    /status code 5\d\d/.test(low) ||
    low.includes('vazio do ao3') ||
    low.includes('inesperada do ao3')
  ) {
    return 'unavailable';
  }
  return 'unknown';
}

/**
 * Indisponibilidade e bloqueio compartilham o mesmo texto: a causa exata não é
 * confiável em todo aparelho/rede, então o aviso cobre as duas possibilidades.
 * Isso vale para o estado inline, para o diálogo e para a notificação.
 */
function translated(kind: Ao3ErrorKind, part: 'title' | 'body'): string {
  const key = kind === 'unavailable' || kind === 'blocked' ? 'ao3_issue' : kind;
  return i18n.t(`errors.${key}.${part}`);
}

export function friendlyError(e: unknown): string {
  return translated(errorKind(e), 'body');
}

export function errorTitle(e: unknown): string {
  return translated(errorKind(e), 'title');
}
