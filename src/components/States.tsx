import { CloudOff, Loader2, SearchX, ServerCrash, ShieldAlert, TimerOff, WifiOff, CircleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from './ui/button';
import { openAo3, openOtw } from '../lib/external';
import type { Ao3ErrorKind } from '../services/ao3Errors';
import { errorKind, errorTitle, friendlyError } from '../utils/errors';

export function Loading() {
  return (
    <div className="flex items-center justify-center py-10">
      <Loader2 className="animate-spin text-muted-foreground" size={28} />
    </div>
  );
}
export function SkeletonCard() {
  return <div className="h-28 animate-pulse rounded-xl bg-muted" />;
}
export function EmptyState({ icon, message, actionLabel, onAction }: {
  icon: React.ReactNode; message: string; actionLabel?: string; onAction?: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[42vh] w-full max-w-sm flex-col items-center justify-center px-8 py-10 text-center">
      <div className="text-muted-foreground">{icon}</div>
      <p className="mt-3 text-sm text-muted-foreground">{message}</p>
      {actionLabel && onAction && <Button className="mt-4" onClick={onAction}>{actionLabel}</Button>}
    </div>
  );
}

const ERROR_ICONS: Record<Ao3ErrorKind, typeof CircleAlert> = {
  blocked: ShieldAlert,
  unavailable: ServerCrash,
  rate_limited: TimerOff,
  offline: WifiOff,
  timeout: TimerOff,
  not_found: SearchX,
  unknown: CircleAlert,
};

/**
 * Estado de erro com a causa explícita. Indisponibilidade e bloqueio usam o
 * mesmo aviso: a causa exata não é confiável em todo aparelho/rede, então o
 * texto assume as duas possibilidades e oferece os links de apoio.
 */
export function ErrorState({
  error,
  onRetry,
  retryLabel,
}: {
  error: unknown;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  const { t } = useTranslation();
  const kind = errorKind(error);
  const Icon = ERROR_ICONS[kind] ?? CloudOff;
  const ao3Issue = kind === 'unavailable' || kind === 'blocked';
  return (
    <div className="mx-auto flex min-h-[42vh] w-full max-w-sm flex-col items-center justify-center px-8 py-10 text-center">
      <div className="text-muted-foreground"><Icon size={40} /></div>
      <h2 className="mt-3 text-base font-bold">
        {ao3Issue ? t('errors.ao3_issue.title') : errorTitle(error)}
      </h2>
      <p className="mt-1.5 text-sm text-muted-foreground">
        {ao3Issue ? t('errors.ao3_issue.body') : friendlyError(error)}
      </p>
      {ao3Issue && (
        <div className="mt-1 flex flex-col items-center">
          <Button variant="link" className="h-auto p-0 text-xs" onClick={() => void openOtw()}>
            {t('settings.support_otw')}
          </Button>
          <Button variant="link" className="h-auto p-0 text-xs" onClick={() => void openAo3()}>
            {t('settings.open_ao3_browser')}
          </Button>
        </div>
      )}
      {onRetry && (
        <Button className="mt-4" onClick={onRetry}>
          {retryLabel ?? t('common.retry')}
        </Button>
      )}
    </div>
  );
}
