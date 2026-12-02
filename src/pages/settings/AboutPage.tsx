import { useTranslation } from 'react-i18next';
import { Globe, Link } from 'lucide-react';
import { Separator } from '../../components/ui/separator';
import { Button } from '../../components/ui/button';
import { CollapsingPage } from '../../components/CollapsingPage';
import { Rao3Logo } from '../../components/Rao3Logo';
import { getAppVersion } from '../../constants/version';
import { APP_BUILD, AO3_URL, OTW_SUPPORT_URL } from '../../constants/ao3';
import { openExternal } from '../../lib/external';

export function AboutPage() {
  const { t } = useTranslation();
  const version = getAppVersion();

  return (
    <CollapsingPage title={t('settings.about')}>
      <div>
        <div className="flex flex-col items-center py-4 text-center">
          <div className="shadow-sm ring-1 ring-black/5 dark:ring-white/10 rounded-[22%] w-[84px] h-[84px]">
            <Rao3Logo size={84} className="w-full h-full" />
          </div>
          <h1 className="mt-2 text-xl font-bold">Read AO3</h1>
          <p className="text-muted-foreground">{t('settings.version')} {version}</p>
          <p className="font-mono text-xs text-muted-foreground">Build {APP_BUILD}</p>
        </div>

        <Separator className="my-2" />

        <p className="text-sm text-muted-foreground">{t('settings.about_text')}</p>

        <div className="space-y-3">
          <Button
            variant="ghost"
            className="w-full justify-start px-3 py-3 text-left font-bold"
            onClick={() => void openExternal(AO3_URL)}
          >
            <span className="flex items-center gap-2">
              <Globe size={18} />
              {t('settings.open_ao3')}
            </span>
            <Link size={18} className="ml-auto shrink-0" />
          </Button>

          <Button
            variant="ghost"
            className="w-full justify-start px-3 py-3 text-left font-bold"
            onClick={() => void openExternal(OTW_SUPPORT_URL)}
          >
            <span className="flex items-center gap-2">
              <Globe size={18} />
              {t('settings.support_otw')}
            </span>
            <Link size={18} className="ml-auto shrink-0" />
          </Button>
        </div>
      </div>
    </CollapsingPage>
  );
}
