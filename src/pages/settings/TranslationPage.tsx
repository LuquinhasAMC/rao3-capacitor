import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '../../components/ui/accordion';
import { CollapsingPage } from '../../components/CollapsingPage';
import { SettingsRow } from '../../components/SettingsRow';
import { SettingsSection } from '../../components/SettingsSection';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTranslationStore } from '../../store/useTranslationStore';
import { LANGUAGES } from '../../constants/languages';
import { friendlyError } from '../../utils/errors';
import { notifyError } from '../../lib/notify';

export function TranslationPage() {
  const { t } = useTranslation();
  const { defaultTranslationLanguage, setDefaultLang } = useSettingsStore();
  const { downloadedModels, downloading, downloadModel, deleteModel } = useTranslationStore();
  const reconcileModels = useTranslationStore((s) => s.reconcileModels);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [spaceText, setSpaceText] = useState<string | null>(null);

  useEffect(() => {
    void reconcileModels().catch(() => undefined);
  }, [reconcileModels]);

  // Só modelos efetivamente baixados aparecem no seletor de idioma padrão.
  const availableLanguages = LANGUAGES.filter((l) => downloadedModels[l.code]);
  const firstAvailable = availableLanguages[0]?.code;
  const selectedDefault = downloadedModels[defaultTranslationLanguage]
    ? defaultTranslationLanguage
    : firstAvailable;

  // Se o idioma padrão foi removido, promove o primeiro modelo restante.
  useEffect(() => {
    if (firstAvailable && !downloadedModels[defaultTranslationLanguage]) {
      setDefaultLang(firstAvailable);
    }
  }, [firstAvailable, defaultTranslationLanguage, downloadedModels, setDefaultLang]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const est = await navigator.storage?.estimate?.();
        const usedMB = est?.usage != null ? Math.round(est.usage / 1048576) : '—';
        const modelsMB = Object.values(downloadedModels).reduce((a, m) => a + (m?.sizeMB ?? 0), 0);
        if (alive) setSpaceText(t('settings.space_line', { models: modelsMB, used: usedMB }));
      } catch { /* segue */ }
    })();
    return () => {
      alive = false;
    };
  }, [downloadedModels, t]);

  const codes = Object.keys(downloadedModels);
  return (
    <CollapsingPage title={t('settings.translation')}>
      <SettingsSection title={t('settings.group_default')}>
        <SettingsRow
          title={t('settings.default_lang')}
          description={t('settings.default_lang_desc')}
          right={
            <Select
              value={selectedDefault}
              onValueChange={setDefaultLang}
              disabled={availableLanguages.length === 0}
            >
              <SelectTrigger className="w-44">
                <SelectValue placeholder={t('settings.no_models_short')} />
              </SelectTrigger>
              <SelectContent>
                {availableLanguages.map((l) => (
                  <SelectItem key={l.code} value={l.code}>{l.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          }
        />
      </SettingsSection>

      <SettingsSection title={t('settings.group_models', { n: codes.length })}>
        {spaceText && <p className="py-2 text-xs text-muted-foreground">{spaceText}</p>}
        {codes.length === 0 && (
          <p className="py-3 text-sm text-muted-foreground">{t('settings.no_models')}</p>
        )}
        {codes.map((code) => {
          const m = downloadedModels[code];
          if (!m) return null;
          return (
            <SettingsRow
              key={code}
              title={LANGUAGES.find((l) => l.code === code)?.label ?? code}
              description={t('settings.on_device', { n: m.sizeMB })}
              right={
                <Button variant="outline" size="sm" onClick={() => setPendingDelete(code)}>
                  <Trash2 size={16} /> {t('common.delete')}
                </Button>
              }
            />
          );
        })}
        {codes.length > 0 && <div className="h-3" />}
      </SettingsSection>

      <SettingsSection title={t('settings.group_download')} card={false}>
        <Accordion type="single" collapsible>
          <AccordionItem value="catalog" className="border-b-0">
            <AccordionTrigger className="text-sm font-bold">
              {t('settings.download_lang')}
            </AccordionTrigger>
            <AccordionContent className="space-y-1">
              {LANGUAGES.filter((l) => !downloadedModels[l.code]).map((l) => {
                const busy = downloading[l.code] !== undefined;
                return (
                  <div key={l.code} className="flex items-center justify-between gap-3 py-1.5">
                    <div>
                      <p className="font-bold">{l.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {busy ? t('settings.preparing') : `${l.sizeMB} MB`}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => {
                        downloadModel(l.code)
                          .then(() => setDefaultLang(l.code))
                          .catch((e: unknown) => notifyError(e, `${l.label}: ${friendlyError(e)}`));
                      }}
                    >
                      {t('settings.download')}
                    </Button>
                  </div>
                );
              })}
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </SettingsSection>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={t('common.confirm_title')}
        body={t('settings.delete_model_confirm')}
        confirmLabel={t('common.confirm')}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          const code = pendingDelete;
          setPendingDelete(null);
          if (code) {
            void deleteModel(code).catch((e: unknown) => notifyError(e));
          }
        }}
      />
    </CollapsingPage>
  );
}
