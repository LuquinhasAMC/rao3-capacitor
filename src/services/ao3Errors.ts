/**
 * Erros do AO3 classificados por causa. A interface usa o `kind` para
 * diferenciar uma indisponibilidade temporária do site de um bloqueio
 * anti-robôs, falta de conexão ou limite de requisições.
 */
export type Ao3ErrorKind =
  | 'blocked'
  | 'unavailable'
  | 'rate_limited'
  | 'offline'
  | 'timeout'
  | 'not_found'
  | 'unknown';

export class Ao3Error extends Error {
  readonly kind: Ao3ErrorKind;
  readonly status?: number;

  constructor(kind: Ao3ErrorKind, message?: string, status?: number) {
    super(message ?? kind);
    this.name = 'Ao3Error';
    this.kind = kind;
    this.status = status;
  }
}

export function isAo3Error(error: unknown): error is Ao3Error {
  return error instanceof Ao3Error;
}

export function ao3ErrorKind(error: unknown): Ao3ErrorKind | undefined {
  return isAo3Error(error) ? error.kind : undefined;
}
