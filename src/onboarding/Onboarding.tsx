import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft, ArrowRight, Blend, BookOpenText, Check, Contrast, Download, Eye, EyeOff, History,
  Languages, Monitor, Moon, Sun,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { cn } from '../lib/utils';
import { setAppLanguage } from '../i18n';
import { useSettingsStore, type ExplicitDisplay, type ThemeMode } from '../store/useSettingsStore';

/** Evento disparado pelo botão voltar do Android enquanto a apresentação roda. */
export const ONBOARDING_BACK_EVENT = 'rao3:onboarding-back';

const STEPS = ['language', 'welcome', 'theme', 'content', 'done'] as const;
type Step = (typeof STEPS)[number];

const LANGUAGES = [
  { code: 'en' as const, badge: 'EN', name: 'English' },
  { code: 'pt' as const, badge: 'PT', name: 'Português' },
];

const THEMES: { value: ThemeMode; icon: typeof Sun }[] = [
  { value: 'auto', icon: Monitor },
  { value: 'light', icon: Sun },
  { value: 'dark', icon: Moon },
  { value: 'amoled', icon: Contrast },
];

const CONTENT: { value: ExplicitDisplay; icon: typeof Eye }[] = [
  { value: 'show', icon: Eye },
  { value: 'blur', icon: Blend },
  { value: 'hide', icon: EyeOff },
];

const STEP_ICONS: Record<Step, typeof Sun> = {
  language: Languages,
  welcome: BookOpenText,
  theme: Sun,
  content: Eye,
  done: Check,
};

/**
 * Apresentação + configurações iniciais, na primeira abertura do app.
 *
 * O idioma vem primeiro porque todo o resto da sequência depende dele, e o
 * inglês já chega selecionado. As escolhas valem na hora (tema e 18+ são
 * aplicados de verdade, não só guardados), então a pessoa vê o resultado
 * enquanto decide.
 */
export function Onboarding() {
  const { t, i18n } = useTranslation();
  const themeMode = useSettingsStore((s) => s.themeMode);
  const setThemeMode = useSettingsStore((s) => s.setThemeMode);
  const explicitDisplay = useSettingsStore((s) => s.explicitDisplay);
  const setExplicitDisplay = useSettingsStore((s) => s.setExplicitDisplay);
  const finishOnboarding = useSettingsStore((s) => s.finishOnboarding);
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const step = STEPS[index] ?? 'language';
  const scrollerRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const miniTitleRef = useRef<HTMLSpanElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const lang = i18n.language?.startsWith('pt') ? 'pt' : 'en';

  // Botão voltar do Android: percorre as etapas para trás; na primeira,
  // minimiza o app em vez de encerrar o processo.
  useEffect(() => {
    const onBack = () => {
      if (index > 0) {
        setIndex((current) => Math.max(0, current - 1));
        return;
      }
      void import('@capacitor/app')
        .then(({ App }) => App.minimizeApp())
        .catch(() => undefined);
    };
    window.addEventListener(ONBOARDING_BACK_EVENT, onBack);
    return () => window.removeEventListener(ONBOARDING_BACK_EVENT, onBack);
  }, [index]);

  // Cada etapa começa do topo, com o cabeçalho ainda em estado de faixa.
  useEffect(() => {
    const el = scrollerRef.current;
    if (el) el.scrollTop = 0;
    if (barRef.current) {
      barRef.current.style.backgroundColor = 'transparent';
      barRef.current.style.borderBottomColor = 'transparent';
    }
    if (miniTitleRef.current) miniTitleRef.current.style.opacity = '0';
    if (heroRef.current) {
      heroRef.current.style.opacity = '1';
      heroRef.current.style.transform = 'translate3d(0, 0, 0)';
    }
  }, [index]);

  // Faixa que vira topBar: a faixa rola junto com o conteúdo (fica presa no
  // topo) e a barra ganha fundo, divisória e o título em uma linha; a faixa
  // grande some enquanto isso.
  const onScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    // A faixa some exatamente quando acaba de passar por baixo da barra.
    const span = Math.max(1, (heroRef.current?.offsetHeight ?? 288) - (barRef.current?.offsetHeight ?? 56));
    const p = Math.min(1, Math.max(0, el.scrollTop / span));
    if (barRef.current) {
      barRef.current.style.backgroundColor = p > 0.02 ? 'var(--background)' : 'transparent';
      barRef.current.style.borderBottomColor = p > 0.02 ? 'var(--border)' : 'transparent';
    }
    if (miniTitleRef.current) miniTitleRef.current.style.opacity = String(p);
    if (heroRef.current) {
      heroRef.current.style.opacity = String(1 - p);
      heroRef.current.style.transform = `translate3d(0, ${(-12 * p).toFixed(1)}px, 0)`;
    }
  };

  // Área segura no topo (status bar): usada dentro da faixa, que passa a
  // existir desde o topo da tela — a status bar fica sobre a faixa, não
  // sobre um vão vazio. `--app-safe-top` cobre o edge-to-edge do Android.
  const safeTop = 'max(env(safe-area-inset-top, 0px), var(--app-safe-top, 0px))';
  const barHeight = '3.5rem';

  const last = index === STEPS.length - 1;
  const StepIcon = STEP_ICONS[step] ?? BookOpenText;
  const stepTitle = t(`onboarding.${step}_title`);
  const stepBody = t(`onboarding.${step}_body`);

  const summaryRow = (label: string, value: string) => (
    <div key={label} className="flex items-center justify-between gap-4 py-3">
      <span className="text-[15px] font-bold">{label}</span>
      <span className="shrink-0 text-sm text-muted-foreground">{value}</span>
    </div>
  );

  const goNext = () => {
    if (last) {
      finishOnboarding();
      // Sai da página da apresentação para a biblioteca.
      navigate('/library', { replace: true });
      return;
    }
    setIndex((current) => Math.min(STEPS.length - 1, current + 1));
  };
  const goBack = () => setIndex((current) => Math.max(0, current - 1));

  return (
    <div className="flex h-full flex-col bg-background text-foreground">
      {/* Faixa superior + conteúdo rolam juntos: a faixa é o começo da
          página, no mesmo nível do resto, não uma barra fixa. Só a navegação
          fica fora da rolagem. */}
      <div ref={scrollerRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {/* Barra que nasce da faixa: presa no topo, sem fundo enquanto a faixa
            está inteira e sólida (com divisória) depois que a rolagem começa. */}
        <header
          ref={barRef}
          className="sticky top-0 z-30 border-b border-transparent transition-colors duration-200"
          style={{ paddingTop: safeTop }}
        >
          <div className="mx-auto flex h-14 w-full max-w-md items-center px-5">
            <span
              ref={miniTitleRef}
              className="min-w-0 truncate text-[15px] font-bold"
              style={{ opacity: 0 }}
            >
              {stepTitle}
            </span>
          </div>
        </header>

        <section
          ref={heroRef}
          className="border-b border-border/60 bg-muted/55"
          style={{
            // Sobe sob a barra (e sob a status bar) para o fundo da faixa
            // começar no topo da tela; o recuo interno mantém o conteúdo
            // abaixo da barra.
            marginTop: `calc(-1 * (${barHeight} + ${safeTop} + 1px))`,
            paddingTop: safeTop,
          }}
        >
          <div
            className="mx-auto flex h-72 w-full max-w-md flex-col justify-end gap-4 px-5 pb-5"
            style={{ paddingTop: barHeight }}
          >
            <StepIcon
              size={136}
              strokeWidth={1.2}
              aria-hidden
              className="text-muted-foreground/70"
            />
            <h1 className="text-[26px] leading-tight font-bold">{stepTitle}</h1>
          </div>
        </section>

      {/* min-h-full garante rolagem suficiente em etapas curtas; o pt-20
          mantém o texto abaixo da barra quando a rolagem chega ao fim. */}
      <div className="mx-auto w-full min-h-full max-w-md px-5 pt-20 pb-6">
          <div className="w-full">
          <p className="text-sm leading-relaxed text-muted-foreground">{stepBody}</p>
            {step === 'language' && (
              <>
                <div className="mt-6 space-y-2">
                  {LANGUAGES.map((option) => {
                    const selected = lang === option.code;
                    return (
                      <button
                        key={option.code}
                        type="button"
                        onClick={() => setAppLanguage(option.code)}
                        aria-pressed={selected}
                        className={cn(
                          'flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-left transition-colors',
                          selected ? 'border-primary bg-primary/5' : 'border-border bg-card',
                        )}
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-bold">
                          {option.badge}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-bold">{option.name}</span>
                        </span>
                        <span
                          className={cn(
                            'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
                            selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
                          )}
                        >
                          {selected && <Check size={13} strokeWidth={3} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-3 text-xs text-muted-foreground">{t('onboarding.language_footer')}</p>
              </>
            )}

            {step === 'welcome' && (
              <>
                <ul className="mt-6 divide-y rounded-2xl border bg-card">
                  {[
                    { icon: Download, key: 'offline' },
                    { icon: Languages, key: 'offline_translation' },
                    { icon: History, key: 'progress' },
                  ].map(({ icon: Icon, key }) => (
                    <li key={key} className="flex gap-3 px-4 py-3.5">
                      <Icon size={20} className="mt-0.5 shrink-0 text-primary" />
                      <span className="min-w-0">
                        <span className="block text-[15px] font-bold">{t(`onboarding.${key}_title`)}</span>
                        <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                          {t(`onboarding.${key}_body`)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-muted-foreground">{t('onboarding.welcome_footer')}</p>
              </>
            )}

            {step === 'theme' && (
              <>
                <div className="mt-6 grid grid-cols-2 gap-2">
                  {THEMES.map(({ value, icon: Icon }) => {
                    const selected = themeMode === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setThemeMode(value)}
                        aria-pressed={selected}
                        className={cn(
                          'flex flex-col items-start gap-1.5 rounded-2xl border p-3.5 text-left transition-colors',
                          selected ? 'border-primary bg-primary/5' : 'border-border bg-card',
                        )}
                      >
                        <Icon size={20} className={selected ? 'text-primary' : 'text-muted-foreground'} />
                        <span className="text-sm font-bold">{t(`settings.${value}`)}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-3 text-xs text-muted-foreground">{t('onboarding.theme_footer')}</p>
              </>
            )}

            {step === 'content' && (
              <>
                <div className="mt-6 space-y-2">
                  {CONTENT.map(({ value, icon: Icon }) => {
                    const selected = explicitDisplay === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setExplicitDisplay(value)}
                        aria-pressed={selected}
                        className={cn(
                          'flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-left transition-colors',
                          selected ? 'border-primary bg-primary/5' : 'border-border bg-card',
                        )}
                      >
                        <Icon
                          size={20}
                          className={cn('shrink-0', selected ? 'text-primary' : 'text-muted-foreground')}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-bold">{t(`settings.explicit_${value}`)}</span>
                        </span>
                        <span
                          className={cn(
                            'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
                            selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
                          )}
                        >
                          {selected && <Check size={13} strokeWidth={3} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-3 text-xs text-muted-foreground">{t('onboarding.content_footer')}</p>
              </>
            )}

            {step === 'done' && (
              <>
                <div className="mt-6 divide-y rounded-2xl border bg-card px-4">
                  {summaryRow(
                    t('onboarding.summary_language'),
                    LANGUAGES.find((l) => l.code === lang)?.name ?? 'English',
                  )}
                  {summaryRow(t('onboarding.summary_theme'), t(`settings.${themeMode}`))}
                  {summaryRow(
                    t('onboarding.summary_content'),
                    t(`settings.explicit_${explicitDisplay}`),
                  )}
                </div>
                <p className="mt-3 text-xs text-muted-foreground">{t('onboarding.done_footer')}</p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Navegação: dois botões redondos com o progresso entre eles. O
          voltar nunca some — na primeira etapa ele fica desativado. */}
      <div className="mx-auto flex w-full max-w-md shrink-0 items-center gap-3 px-5 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button
          size="icon"
          className="h-12 w-12 shrink-0 rounded-full"
          disabled={index === 0}
          onClick={goBack}
          aria-label={t('onboarding.back')}
        >
          <ArrowLeft size={20} />
        </Button>
        <div className="flex flex-1 items-center gap-1.5" aria-hidden>
          {STEPS.map((name, i) => (
            <span
              key={name}
              className={cn(
                'h-1 flex-1 rounded-full transition-colors',
                i <= index ? 'bg-primary' : 'bg-border',
              )}
            />
          ))}
        </div>
        <Button
          size="icon"
          className="h-12 w-12 shrink-0 rounded-full"
          onClick={goNext}
          aria-label={last ? t('onboarding.start') : t('onboarding.next')}
        >
          {last ? <Check size={20} /> : <ArrowRight size={20} />}
        </Button>
      </div>
    </div>
  );
}
