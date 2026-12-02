import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '../../components/ui/button';
import { Switch } from '../../components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import { CollapsingPage } from '../../components/CollapsingPage';
import { SettingsRow } from '../../components/SettingsRow';
import { SettingsSection } from '../../components/SettingsSection';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useWorkStore, type BackupPayload } from '../../store/useWorkStore';
import { cache } from '../../services/cache';
import { saveBackupFile } from '../../lib/backupFile';

/** Lê o arquivo de backup aceitando apenas o formato que o app exporta. */
function parseBackup(text: string): BackupPayload | null {
  try {
    const raw = JSON.parse(text) as Record<string, unknown>;
    const favorites = Array.isArray(raw.favorites)
      ? raw.favorites.filter((id): id is string => typeof id === 'string')
      : [];
    const history = Array.isArray(raw.history) ? raw.history : [];
    const favoriteWorks =
      raw.favoriteWorks && typeof raw.favoriteWorks === 'object'
        ? (raw.favoriteWorks as BackupPayload['favoriteWorks'])
        : {};
    if (favorites.length === 0 && history.length === 0) return null;
    return { favorites, favoriteWorks, history: history as BackupPayload['history'] };
  } catch {
    return null;
  }
}

export function StoragePage() {
  const { t } = useTranslation();
  const { dataSaverMode, toggleDataSaver } = useSettingsStore();
  const favorites = useWorkStore((s) => s.favorites);
  const favoriteWorks = useWorkStore((s) => s.favoriteWorks);
  const history = useWorkStore((s) => s.history);
  const importData = useWorkStore((s) => s.importData);
  const [chapterCount, setChapterCount] = useState(() => cache.chapterCount());
  const [confirmClear, setConfirmClear] = useState(false);
  const [pendingImport, setPendingImport] = useState<BackupPayload | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const applyImport = (mode: 'merge' | 'replace') => {
    if (!pendingImport) return;
    const result = importData(pendingImport, mode);
    setPendingImport(null);
    toast.success(t('settings.import_done', { fav: result.favorites, hist: result.history }));
  };

  return (
    <CollapsingPage title={t('settings.storage')}>
      <SettingsSection title={t('settings.group_storage')}>
        <SettingsRow
          title={t('settings.cached_chapters', { n: chapterCount })}
          description={t('settings.cached_chapters_desc')}
          right={<Button variant="outline" onClick={() => setConfirmClear(true)}>{t('settings.clear')}</Button>}
        />
      </SettingsSection>

      <SettingsSection title={t('settings.group_data')}>
        <SettingsRow
          title={t('settings.data_saver')}
          description={t('settings.data_saver_desc')}
          right={<Switch checked={dataSaverMode} onCheckedChange={toggleDataSaver} />}
        />
      </SettingsSection>

      <SettingsSection title={t('settings.group_backup')}>
        <SettingsRow
          title={t('settings.export')}
          description={t('settings.backup_desc')}
          right={
            <Button
              onClick={() => {
                // Nome com data e hora locais para não sobrescrever backups antigos.
                const now = new Date();
                const pad = (n: number) => String(n).padStart(2, '0');
                const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
                  + `-${pad(now.getHours())}${pad(now.getMinutes())}`;
                const fileName = `read-ao3-backup-${stamp}.json`;
                const data = JSON.stringify(
                  { favorites, favoriteWorks, history, exportedAt: new Date().toISOString() },
                  null,
                  2,
                );
                void saveBackupFile(fileName, data)
                  .then((path) => toast.success(t('settings.export_done', { path })))
                  .catch(() => toast.error(t('settings.export_failed')));
              }}
            >
              {t('settings.export_btn')}
            </Button>
          }
        />
        <SettingsRow
          title={t('settings.import_title')}
          description={t('settings.import_desc')}
          right={
            <Button variant="outline" onClick={() => fileRef.current?.click()}>
              {t('settings.import')}
            </Button>
          }
        />
      </SettingsSection>

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          void file.text().then((text) => {
            const parsed = parseBackup(text);
            if (!parsed) {
              toast.error(t('settings.import_invalid'));
              return;
            }
            setPendingImport(parsed);
          });
        }}
      />

      <Dialog open={pendingImport !== null} onOpenChange={(o) => { if (!o) setPendingImport(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('settings.import_title')}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t('settings.import_body', {
              fav: pendingImport?.favorites?.length ?? 0,
              hist: pendingImport?.history?.length ?? 0,
              cfav: favorites.length,
              chist: history.length,
            })}
          </p>
          <div className="space-y-1 pt-1">
            <Button className="w-full" onClick={() => applyImport('merge')}>
              {t('settings.import_merge')}
            </Button>
            <p className="text-xs leading-snug text-muted-foreground">
              {t('settings.import_merge_warn')}
            </p>
            <Button variant="destructive" className="mt-3 w-full" onClick={() => applyImport('replace')}>
              {t('settings.import_replace')}
            </Button>
            <p className="text-xs leading-snug text-muted-foreground">
              {t('settings.import_replace_warn')}
            </p>
          </div>
          <Button variant="outline" className="mt-2 w-full" onClick={() => setPendingImport(null)}>
            {t('common.cancel')}
          </Button>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmClear}
        title={t('common.confirm_title')}
        body={t('settings.clear_cache_confirm')}
        confirmLabel={t('common.confirm')}
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false);
          void cache.clearChapters().then(() => setChapterCount(0));
        }}
      />
    </CollapsingPage>
  );
}
