import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Capacitor } from '@capacitor/core';
import { BottomNav } from './BottomNav';
import { Toaster } from './ui/sonner';
import { useSettingsStore, applyTheme, applyInterfaceEffects, isDarkLike, type ThemeMode } from '../store/useSettingsStore';
import { useReaderUiStore } from '../store/useReaderUiStore';
import { useTranslationStore } from '../store/useTranslationStore';
import { NavigationHost } from '../navigation/NavigationHost';
import { Onboarding, ONBOARDING_BACK_EVENT } from '../onboarding/Onboarding';
import { UpdateDialog } from './UpdateDialog';
import { useUpdateStore } from '../store/useUpdateStore';
import { APP_VERSION } from '../constants/version';
import { cn } from '../lib/utils';

/** Sombreado na cor do fundo na borda inferior do app. Some quando a tela
 *  ativa chega ao fim da rolagem (aí não há mais conteúdo passando por baixo). */
function BottomFade() {
  const { pathname } = useLocation();
  const [hidden, setHidden] = useState(false);
  // A leitura tem os próprios sombreados dentro do visualizador de texto;
  // o sombreado da tela não aparece ali.
  const isReader = pathname.startsWith('/chapter/') && !pathname.endsWith('/translate');
  useEffect(() => {
    let frame = 0;
    const check = () => {
      frame = 0;
      const all = document.querySelectorAll<HTMLElement>('[data-screen-scroller][data-screen-active="true"]');
      const el = all[all.length - 1];
      const atBottom = !!el && el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
      setHidden((cur) => (cur === atBottom ? cur : atBottom));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    check();
    document.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);
    const ro = new ResizeObserver(schedule);
    ro.observe(document.body);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      document.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
      ro.disconnect();
    };
  }, [pathname]);
  return (
    <div
      aria-hidden
      className={cn(
        'pointer-events-none fixed inset-x-0 bottom-0 z-30 h-28 bg-linear-to-t from-background via-background/70 to-transparent transition-opacity duration-200',
        (hidden || isReader) && 'opacity-0',
      )}
    />
  );
}

const TAB_ROUTES = ['/library', '/search', '/settings'];

function isTabRoot(pathname: string): boolean {
  return pathname === '/' || TAB_ROUTES.includes(pathname);
}

async function syncStatusBar(dark: boolean, pureBlack: boolean): Promise<void> {
  try {
    if (!Capacitor.isNativePlatform()) {
      document.documentElement.style.setProperty('--app-safe-top', '0px');
      return;
    }
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    // Sem overlay: WebView começa abaixo da status bar; cor e ícones acompanham o tema.
    await StatusBar.setBackgroundColor({ color: pureBlack ? '#000000' : dark ? '#09090b' : '#ffffff' });
    await StatusBar.setStyle({ style: dark ? Style.Light : Style.Dark });
    // Em aparelhos com edge-to-edge a WebView pode ficar sob a status bar.
    // O Sonner usa esta medida (junto com env(safe-area-inset-top)) para não
    // esconder a primeira notificação atrás do relógio.
    const info = await StatusBar.getInfo();
    const top = info.overlays ? Math.max(0, info.height) : 0;
    document.documentElement.style.setProperty('--app-safe-top', `${top}px`);
  } catch { /* web ou indisponível */ }
}

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const themeMode = useSettingsStore((s) => s.themeMode);
  const interfaceEffects = useSettingsStore((s) => s.interfaceEffects);
  const onboarded = useSettingsStore((s) => s.onboarded);
  const reconcileModels = useTranslationStore((s) => s.reconcileModels);
  const checkUpdates = useUpdateStore((s) => s.check);
  const updatePrompt = useUpdateStore((s) => s.promptVersion);
  const updateRelease = useUpdateStore((s) => s.release);
  const dismissUpdatePrompt = useUpdateStore((s) => s.dismissPrompt);
  const [dismissedUpdate, setDismissedUpdate] = useState<string | null>(null);
  const updateOpen = updatePrompt !== null && dismissedUpdate !== updatePrompt;
  const pathnameRef = useRef(location.pathname);
  useEffect(() => {
    pathnameRef.current = location.pathname;
  }, [location.pathname]);

  const isWelcome = location.pathname === '/welcome';

  // O WebView abre em https://localhost/ (sem hash). Sem canonicalizar, a
  // rota fica "/" e a BottomNav se considera fora das abas: a barra aparece,
  // mas fica com pointer-events:none e os toques caem nos controles ocultos.
  // Enquanto a apresentação não terminar, a rota canônica é /welcome.
  useLayoutEffect(() => {
    if (location.pathname === '/') {
      navigate(onboarded ? '/library' : '/welcome', { replace: true });
      return;
    }
    // Apresentação é uma página: sem ela concluída, qualquer outra rota cai
    // nela. Concluída, ela continua acessível pelo endereço (útil para rever
    // a tela); quem sai dela é o botão final.
    if (!onboarded && !isWelcome) navigate('/welcome', { replace: true });
  }, [location.pathname, navigate, onboarded, isWelcome]);

  useEffect(() => {
    const mode = themeMode as ThemeMode;
    applyTheme(mode);
    void syncStatusBar(isDarkLike(mode), mode === 'amoled');
  }, [themeMode]);

  useEffect(() => {
    applyInterfaceEffects(interfaceEffects);
    if (interfaceEffects) return;
    // Se o modo for desligado no meio de uma transição, não deixa filtros
    // imperativos presos nos elementos de navegação.
    document.querySelectorAll<HTMLElement>('[data-nav-layer], [data-tab-panel], [data-tab-view]').forEach((el) => {
      el.style.filter = '';
      el.style.opacity = '';
      el.style.willChange = '';
    });
    document.querySelectorAll<HTMLElement>('[data-behind-scrim]').forEach((el) => {
      el.style.opacity = '0';
      el.style.willChange = '';
    });
  }, [interfaceEffects]);

  // O ML Kit pode já ter modelos instalados (inclusive o inglês de fábrica);
  // reconcilia uma vez, mas fora do caminho crítico da abertura: a consulta
  // ao Play Services é lenta e não é necessária para o primeiro frame.
  useEffect(() => {
    const run = () => { void reconcileModels().catch(() => undefined); };
    const idleWindow = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (idleWindow.requestIdleCallback) {
      const id = idleWindow.requestIdleCallback(run, { timeout: 2500 });
      return () => idleWindow.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(run, 1800);
    return () => window.clearTimeout(id);
  }, [reconcileModels]);

  // Verificação de versão nova na abertura do app, fora do caminho crítico da
  // primeira pintura e só depois da apresentação concluída.
  useEffect(() => {
    if (!onboarded) return;
    const id = window.setTimeout(() => { void checkUpdates({ prompt: true }); }, 1500);
    return () => window.clearTimeout(id);
  }, [onboarded, checkUpdates]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      if (useSettingsStore.getState().themeMode === 'auto') {
        applyTheme('auto');
        void syncStatusBar(mq.matches, false);
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Botão voltar nativo (Android): volta na pilha em vez de fechar o app.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let listener: { remove: () => Promise<void> } | null = null;
    let cancelled = false;
    void import('@capacitor/app').then(({ App }) => {
      if (cancelled) return;
      void App.addListener('backButton', ({ canGoBack }) => {
        // 0) Na apresentação inicial, voltar percorre as etapas.
        if (!useSettingsStore.getState().onboarded) {
          window.dispatchEvent(new Event(ONBOARDING_BACK_EVENT));
          return;
        }
        // 1) Se há modal/dialog aberto, fecha com Escape em vez de navegar.
        const dialog = document.querySelector('[role="dialog"], [data-slot="dialog-content"]');
        if (dialog) {
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
          return;
        }
        // 1b) Em fullscreen da leitura, voltar só sai do fullscreen.
        if (useReaderUiStore.getState().fullscreen) {
          useReaderUiStore.getState().setFullscreen(false);
          return;
        }
        const pathname = pathnameRef.current;
        // 2) Nas raízes, minimiza em vez de encerrar o processo.
        if (isTabRoot(pathname)) {
          void App.minimizeApp();
          return;
        }
        // 3) Em telas internas, volta na pilha (não fecha o app).
        if (canGoBack) {
          navigate(-1);
        } else {
          void App.minimizeApp();
        }
      }).then((h) => {
        listener = h;
      });
    });
    return () => {
      cancelled = true;
      if (listener) void listener.remove();
    };
  }, [navigate]);

  // Bloqueia menu de long-press, seleção e arrastar links/imagens (fora de inputs).
  useEffect(() => {
    const onContextMenu = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest?.('input, textarea, [contenteditable="true"]')) return;
      e.preventDefault();
    };
    const onDragStart = (e: DragEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest?.('a, img')) e.preventDefault();
    };
    const onSelectStart = (e: Event) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest?.('input, textarea, [contenteditable="true"]')) return;
      e.preventDefault();
    };
    window.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('dragstart', onDragStart);
    document.addEventListener('selectstart', onSelectStart);
    return () => {
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('dragstart', onDragStart);
      document.removeEventListener('selectstart', onSelectStart);
    };
  }, []);

  // A apresentação roda como página (/welcome), sem as barras do app.
  if (isWelcome || !onboarded) {
    return (
      <div className="h-dvh overflow-hidden overscroll-none bg-background text-foreground">
        {isWelcome && <Onboarding />}
        <Toaster theme={isDarkLike(themeMode) ? 'dark' : 'light'} />
      </div>
    );
  }

  return (
    <div className="h-dvh overflow-hidden overscroll-none bg-background text-foreground">
      {/* A tela e a top bar ocupam a largura toda; só o que fica dentro delas
          é limitado por `.content-col` (o delimitador da interface). O trilho
          lateral se posiciona a partir dessa coluna, com separação padrão. */}
      <div className="relative h-full w-full">
        <NavigationHost />
      </div>
      {/* Sombreado na cor do fundo na borda inferior: o conteúdo some suave
          atrás da barra flutuante. Fica abaixo da BottomNav e não recebe toque. */}
      <BottomFade />
      <BottomNav />
      <Toaster theme={isDarkLike(themeMode) ? 'dark' : 'light'} />
      <UpdateDialog
        open={updateOpen}
        release={updateRelease}
        current={APP_VERSION}
        onOpenChange={(openState) => {
          if (openState) return;
          // Fechar sem baixar não volta a incomodar nesta versão.
          setDismissedUpdate(updatePrompt);
          dismissUpdatePrompt();
        }}
      />
    </div>
  );
}
