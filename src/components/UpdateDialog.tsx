import { useTranslation } from 'react-i18next';
import { Download, ExternalLink } from 'lucide-react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';
import { openExternal } from '../lib/external';
import type { ReleaseInfo } from '../services/update';

/** Aviso de versão nova na abertura do app, com o APK da release à mão. */
export function UpdateDialog({
  open,
  release,
  current,
  onOpenChange,
}: {
  open: boolean;
  release: ReleaseInfo | null;
  current: string;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const url = release?.apkUrl ?? release?.pageUrl ?? null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('update.title')}</DialogTitle>
          <DialogDescription>
            {t('update.description', { current, version: release?.version ?? '' })}
          </DialogDescription>
        </DialogHeader>

        {release?.notes ? (
          <div className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-2xl bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">
            {release.notes}
          </div>
        ) : null}

        <div className="flex flex-col gap-2">
          <Button
            className="w-full"
            disabled={!url}
            onClick={() => {
              if (url) void openExternal(url);
            }}
          >
            {release?.apkUrl ? <Download size={16} /> : <ExternalLink size={16} />}
            {release?.apkUrl ? t('update.download') : t('update.open_release')}
          </Button>
          <Button variant="ghost" className="w-full" onClick={() => onOpenChange(false)}>
            {t('update.later')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
