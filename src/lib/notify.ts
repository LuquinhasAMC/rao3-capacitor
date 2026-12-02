import { toast } from 'sonner';
import { friendlyError } from '../utils/errors';

/** Erros de rede, leitura e tradução sempre passam pela notificação shadcn. */
export function notifyError(error: unknown, fallback?: string): void {
  toast.error(fallback ?? friendlyError(error));
}
