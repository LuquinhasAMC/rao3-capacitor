import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Wrench, BookOpen, Languages, Download, Info, ChevronRight } from 'lucide-react';
import { MainTopBar } from '../components/MainTopBar';
import { getAppVersion } from '../constants/version';
import { APP_BUILD } from '../constants/ao3';

const ITEMS = [
  { to: '/settings/appearance', icon: Wrench, titleKey: 'settings.appearance' },
  { to: '/settings/reading', icon: BookOpen, titleKey: 'settings.reading' },
  { to: '/settings/translation', icon: Languages, titleKey: 'settings.translation' },
  { to: '/settings/storage', icon: Download, titleKey: 'settings.storage' },
  { to: '/settings/about', icon: Info, titleKey: 'settings.about' },
] as const;

export function SettingsHub() {
  const { t } = useTranslation();
  const version = getAppVersion();

  return (
    <>
      <MainTopBar title={t('settings.title')} />
      <div className="content-col px-4 pb-[var(--nav-bottom-space)] pt-4">
        <nav className="divide-y rounded-2xl border bg-card">
          {ITEMS.map(({ to, icon: Icon, titleKey }) => (
            <Link key={to} to={to} className="flex items-center gap-3 px-4 py-3.5">
              <Icon size={22} className="shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold">{t(titleKey)}</span>
              </span>
              <ChevronRight size={18} className="text-muted-foreground" />
            </Link>
          ))}
        </nav>
        <p className="mt-3 text-center font-mono text-xs text-muted-foreground">
          Read AO3 • {t('settings.version')} {version} ({APP_BUILD})
        </p>
      </div>
    </>
  );
}
