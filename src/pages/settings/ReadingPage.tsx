import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { Switch } from '../../components/ui/switch';
import { CollapsingPage } from '../../components/CollapsingPage';
import { SettingsRow } from '../../components/SettingsRow';
import { SettingsSection } from '../../components/SettingsSection';
import { useReaderStore, readerFontStack, type ReaderFont } from '../../store/useReaderStore';

export function ReadingPage() {
  const { t } = useTranslation();
  const r = useReaderStore();
  return (
    <CollapsingPage title={t('settings.reading')}>
      <SettingsSection title={t('settings.preview')} card={false}>
        <div className="rounded-2xl bg-muted p-4">
          <p
            style={{
              fontSize: r.fontSize,
              lineHeight: r.lineHeight,
              fontFamily: readerFontStack(r.fontFamily),
              textAlign: r.textAlign,
            }}
          >
            {t('settings.preview_text')}
          </p>
        </div>
      </SettingsSection>

      <SettingsSection title={t('settings.group_text')}>
        <SettingsRow
          title={t('settings.font_size')}
          description={t('settings.font_size_desc')}
          right={
            <span className="flex items-center gap-1">
              <Button variant="outline" size="icon" onClick={() => r.setFontSize(r.fontSize - 1)} aria-label={t('settings.decrease')}><Minus size={16} /></Button>
              <b className="w-12 text-center">{r.fontSize}</b>
              <Button variant="outline" size="icon" onClick={() => r.setFontSize(r.fontSize + 1)} aria-label={t('settings.increase')}><Plus size={16} /></Button>
            </span>
          }
        />
        <SettingsRow
          title={t('settings.font_family')}
          description={t('settings.font_family_desc')}
          right={
            <Select value={r.fontFamily} onValueChange={(v) => r.setFontFamily(v as ReaderFont)}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="system">{t('settings.font_system')}</SelectItem>
                <SelectItem value="serif">{t('settings.font_serif')}</SelectItem>
                <SelectItem value="mono">{t('settings.font_mono')}</SelectItem>
              </SelectContent>
            </Select>
          }
        />
        <SettingsRow
          title={t('settings.line_height')}
          description={t('settings.line_height_desc')}
          right={
            <span className="flex items-center gap-1">
              <Button variant="outline" size="icon" onClick={() => r.setLineHeight(r.lineHeight - 0.1)} aria-label={t('settings.decrease')}><Minus size={16} /></Button>
              <b className="w-12 text-center">{r.lineHeight.toFixed(1)}</b>
              <Button variant="outline" size="icon" onClick={() => r.setLineHeight(r.lineHeight + 0.1)} aria-label={t('settings.increase')}><Plus size={16} /></Button>
            </span>
          }
        />
        <SettingsRow
          title={t('settings.justify')}
          description={t('settings.justify_desc')}
          right={<Switch checked={r.textAlign === 'justify'} onCheckedChange={r.toggleAlign} />}
        />
      </SettingsSection>

      <SettingsSection title={t('settings.group_reading')}>
        <SettingsRow
          title={t('settings.word_count')}
          description={t('settings.word_count_desc')}
          right={<Switch checked={r.showWordCount} onCheckedChange={r.toggleWordCount} />}
        />
        <SettingsRow
          title={t('settings.keep_awake')}
          description={t('settings.keep_awake_desc')}
          right={<Switch checked={r.keepAwake} onCheckedChange={r.toggleKeepAwake} />}
        />
        <SettingsRow
          title={t('settings.swipe_invert')}
          description={t('settings.swipe_invert_desc')}
          right={<Switch checked={r.swipeInverted} onCheckedChange={r.toggleSwipeInverted} />}
        />
      </SettingsSection>
    </CollapsingPage>
  );
}
