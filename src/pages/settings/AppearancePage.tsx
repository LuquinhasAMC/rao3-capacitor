import { useTranslation } from 'react-i18next';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { Switch } from '../../components/ui/switch';
import { CollapsingPage } from '../../components/CollapsingPage';
import { SettingsRow } from '../../components/SettingsRow';
import { SettingsSection } from '../../components/SettingsSection';
import { useSettingsStore, type ThemeMode } from '../../store/useSettingsStore';
import { setAppLanguage } from '../../i18n';

export function AppearancePage() {
  const { t, i18n } = useTranslation();
  const {
    themeMode, setThemeMode, explicitDisplay, setExplicitDisplay,
    contentWarnings, toggleContentWarnings, interfaceEffects, toggleInterfaceEffects,
    screenGestures, toggleScreenGestures,
  } = useSettingsStore();
  return (
    <CollapsingPage title={t('settings.appearance')}>
      <SettingsSection title={t('settings.group_general')}>
        <SettingsRow
          title={t('settings.language')}
          description={t('settings.language_desc')}
          right={
            <Select value={i18n.language?.startsWith('en') ? 'en' : 'pt'} onValueChange={(v) => setAppLanguage(v as 'pt' | 'en')}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="pt">Português</SelectItem>
                <SelectItem value="en">English</SelectItem>
              </SelectContent>
            </Select>
          }
        />
      </SettingsSection>

      <SettingsSection title={t('settings.group_content')}>
        <SettingsRow
          title={t('settings.explicit_display')}
          description={t('settings.explicit_desc')}
          right={
            <Select value={explicitDisplay} onValueChange={(v) => setExplicitDisplay(v as 'show' | 'blur' | 'hide')}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="show">{t('settings.explicit_show')}</SelectItem>
                <SelectItem value="blur">{t('settings.explicit_blur')}</SelectItem>
                <SelectItem value="hide">{t('settings.explicit_hide')}</SelectItem>
              </SelectContent>
            </Select>
          }
        />
        <SettingsRow
          title={t('settings.content_warnings')}
          description={t('settings.content_warnings_desc')}
          right={<Switch checked={contentWarnings} onCheckedChange={toggleContentWarnings} />}
        />
      </SettingsSection>

      <SettingsSection title={t('settings.group_appearance')}>
        <SettingsRow
          title={t('settings.theme')}
          description={t('settings.theme_desc')}
          right={
            <Select value={themeMode} onValueChange={(v) => setThemeMode(v as ThemeMode)}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">{t('settings.auto')}</SelectItem>
                <SelectItem value="light">{t('settings.light')}</SelectItem>
                <SelectItem value="dark">{t('settings.dark')}</SelectItem>
                <SelectItem value="amoled">{t('settings.amoled')}</SelectItem>
              </SelectContent>
            </Select>
          }
        />
        <SettingsRow
          title={t('settings.interface_effects')}
          description={t('settings.interface_effects_desc')}
          right={<Switch checked={interfaceEffects} onCheckedChange={toggleInterfaceEffects} />}
        />
        <SettingsRow
          title={t('settings.screen_gestures')}
          description={t('settings.screen_gestures_desc')}
          right={<Switch checked={screenGestures} onCheckedChange={toggleScreenGestures} />}
        />
      </SettingsSection>
    </CollapsingPage>
  );
}
