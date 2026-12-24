import { useTranslation } from 'react-i18next';
import { ExternalLink, GitBranch, Globe, MessageSquare, Tag } from 'lucide-react';
import { Separator } from '../../components/ui/separator';
import { Button } from '../../components/ui/button';
import { CollapsingPage } from '../../components/CollapsingPage';
import { Rao3Logo } from '../../components/Rao3Logo';
import { SettingsRow } from '../../components/SettingsRow';
import { SettingsSection } from '../../components/SettingsSection';
import { getAppVersion } from '../../constants/version';
import { AO3_URL, OTW_SUPPORT_URL } from '../../constants/ao3';
import { ISSUES_URL, RELEASES_URL, REPO_URL } from '../../services/update';
import { useUpdateStore } from '../../store/useUpdateStore';
import { openExternal } from '../../lib/external';

/** Linha de link de dentro de um card de ajustes (mesmo desenho das opções). */
function LinkRow({ icon, label, url }: { icon: React.ReactNode; label: string; url: string }) {
  return (
    <Button
      variant="ghost"
      className="h-auto w-full justify-start gap-2 rounded-none px-0 py-3 text-left font-bold"
      onClick={() => void openExternal(url)}
    >
      <span className="shrink-0 text-muted-foreground">{icon}</span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <ExternalLink size={18} className="shrink-0 text-muted-foreground" />
    </Button>
  );
}

export function AboutPage() {
  const { t } = useTranslation();
  const version = getAppVersion();
  const status = useUpdateStore((s) => s.status);
  const release = useUpdateStore((s) => s.release);
  const check = useUpdateStore((s) => s.check);

  const statusText =
    status === 'checking'
      ? t('settings.update_checking')
      : status === 'available'
        ? t('settings.update_available', { version: release?.version ?? '' })
        : status === 'latest'
          ? t('settings.update_latest')
          : status === 'none'
            ? t('settings.update_none')
            : status === 'error'
              ? t('settings.update_error')
              : t('settings.update_hint');

  return (
    <CollapsingPage title={t('settings.about')}>
      <div>
        <div className="flex items-center gap-4 py-4">
          <div className="shrink-0 rounded-[22%] w-[64px] h-[64px]">
            <Rao3Logo size={64} className="w-full h-full" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold">Read AO3</h1>
            <p className="text-muted-foreground">{t('settings.version')} {version}</p>
          </div>
        </div>

        <Separator className="my-2" />

        <p className="text-sm text-muted-foreground">{t('settings.about_text')}</p>

        {/* Os dois atalhos moram no card da sessão, separados por uma linha com
            o título, como as demais seções de ajustes. */}
        <SettingsSection title={t('settings.updates')}>
          <SettingsRow
            title={t('settings.update_installed', { version })}
            description={statusText}
            right={
              <Button
                variant="outline"
                disabled={status === 'checking'}
                onClick={() => void check()}
              >
                {status === 'checking' ? t('settings.update_checking') : t('settings.update_check')}
              </Button>
            }
          />
          {status === 'available' && release ? (
            <SettingsRow
              title={t('settings.update_download_title', { version: release.version })}
              description={t('settings.update_download_desc')}
              right={
                <Button onClick={() => void openExternal(release.apkUrl ?? release.pageUrl)}>
                  {release.apkUrl ? t('settings.update_download') : t('settings.update_open')}
                </Button>
              }
            />
          ) : null}
        </SettingsSection>

        <SettingsSection title={t('settings.support_links')}>
          <LinkRow
            icon={<Globe size={18} />}
            label={t('settings.open_ao3')}
            url={AO3_URL}
          />
          <LinkRow
            icon={<Globe size={18} />}
            label={t('settings.support_otw')}
            url={OTW_SUPPORT_URL}
          />
        </SettingsSection>

        <SettingsSection title={t('settings.project_links')}>
          <LinkRow icon={<Globe size={18} />} label={t('settings.privacy_policy')} url="https://rao3.vercel.app/privacidade" />
          <LinkRow icon={<Globe size={18} />} label={t('settings.site')} url="https://rao3.vercel.app" />
          <LinkRow icon={<GitBranch size={18} />} label={t('settings.github_repo')} url={REPO_URL} />
          <LinkRow icon={<Tag size={18} />} label={t('settings.releases')} url={RELEASES_URL} />
          <LinkRow
            icon={<MessageSquare size={18} />}
            label={t('settings.report_issue')}
            url={ISSUES_URL}
          />
        </SettingsSection>
      </div>
    </CollapsingPage>
  );
}
