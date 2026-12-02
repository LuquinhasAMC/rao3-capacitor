import { useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { SubHeader } from '../components/SubHeader';
import { useSettingsStore } from '../store/useSettingsStore';
import { useTranslationStore } from '../store/useTranslationStore';
import { LANGUAGES } from '../constants/languages';

export function TranslatePage() {
  const { t } = useTranslation();
  const { chapterId } = useParams();
  const [params] = useSearchParams();
  const defaultLang = useSettingsStore((s) => s.defaultTranslationLanguage);
  const setDefaultLang = useSettingsStore((s) => s.setDefaultLang);
  const downloaded = useTranslationStore((s) => s.downloadedModels);
  const available = LANGUAGES.filter((l) => downloaded[l.code]);
  const firstAvailable = available[0]?.code;
  const selected = downloaded[defaultLang] ? defaultLang : firstAvailable;

  useEffect(() => {
    if (firstAvailable && !downloaded[defaultLang]) setDefaultLang(firstAvailable);
  }, [firstAvailable, defaultLang, downloaded, setDefaultLang]);

  return (
    <>
      <SubHeader title={t('chapter.choose_language')} />
      <div className="content-col px-4 pb-10 pt-4">
        <p className="mb-2 text-sm text-muted-foreground">{t('library.chapter')} {chapterId}</p>
        {available.length === 0 ? (
          <p className="rounded-2xl border p-4 text-sm text-muted-foreground">{t('settings.no_models')}</p>
        ) : (
          <div className="divide-y rounded-2xl border">
            {available.map((l) => (
              <button
                key={l.code}
                onClick={() => { setDefaultLang(l.code); window.history.back(); }}
                className="flex w-full items-center justify-between px-4 py-3 text-left"
              >
                <span>
                  <span className={`block ${selected === l.code ? 'font-bold' : ''}`}>{l.label}</span>
                  <span className="text-xs text-muted-foreground">{l.sizeMB} MB • {t('settings.downloaded_suffix')}</span>
                </span>
                {selected === l.code && <Check size={20} />}
              </button>
            ))}
          </div>
        )}
        {available.length === 0 && (
          <Link to="/settings/translation" className="mt-3 inline-block text-sm font-bold underline">
            {t('settings.download_lang')}
          </Link>
        )}
        <Link to={`/chapter/${chapterId}?workId=${params.get('workId') ?? ''}`} className="mt-3 ml-4 inline-block text-sm text-muted-foreground">
          ← {t('chapter.back_to_work')}
        </Link>
      </div>
    </>
  );
}
