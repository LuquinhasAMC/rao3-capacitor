import { useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useNavigationType, useRoutes, type Location } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import { MainTabView } from './MainTabView';
import { ScreenScroller } from './screen-scroll';
import { useTabMotion } from './tab-motion';
import {
  animateBarsHide,
  animateNavSwap,
  getBarsHide,
  prefersReducedMotion,
  registerBackPill,
  resetBackPill,
  setBackPill,
  setNavBackDrag,
  setBarsHide,
  setNavSwap,
  stopBarsHideAnimation,
  stopNavSwapAnimation,
} from './nav-motion';
import { tabIndexFor, tabBehind, appRoutes } from '../routes';
import { EASE_EMPHASIZED } from './easing';
import { blurFilter } from './blur';
import { useReaderUiStore } from '../store/useReaderUiStore';
import { interfaceEffectsEnabled, screenGesturesEnabled } from '../store/useSettingsStore';

type Layer = {
  id: string;
  url: string;
  /** Localização congelada no momento do push: a tela de baixo não deve
   *  enxergar os params da tela de cima. */
  location: Location;
  phase: 'enter' | 'idle' | 'exit';
};

const ENTER_MS = 300;
const EXIT_MS = 250;
const CANCEL_MS = 220;
// Profundidade da tela de baixo: blur + leve escurecimento durante o gesto.
// O filtro só existe enquanto a camada está se movendo e é removido no fim,
// para não manter uma superfície desfocada de tela cheia em repouso.
const BEHIND_DIM = 0.16;
const BEHIND_BLUR = 6;
const LAYER_FADE = 0.2;
// O gesto de voltar pode começar em qualquer ponto da tela. Estes controles
// usam o movimento horizontal para outra coisa e não devem iniciar o gesto.
const SWIPE_IGNORE =
  'input, textarea, select, [contenteditable="true"], [role="slider"], [role="tab"], [data-no-screen-swipe]';

const clamp = (n: number, min: number, max: number): number => (n < min ? min : n > max ? max : n);

function routePattern(url: string): string {
  const clean = url.split('?')[0] ?? url;
  return clean.replace(/^\/(chapter|work|offline)\/[^/]+/, '/$1/:id');
}

function isReaderUrl(url: string): boolean {
  return url.startsWith('/chapter/') && !url.endsWith('/translate');
}

/** Cada camada tem o próprio contexto de rota (params congelados). */
function LayerScreen({ location }: { location: Location }) {
  return useRoutes(appRoutes, location);
}

export function NavigationHost() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();

  const tab = tabIndexFor(location.pathname);
  const isTab = tab >= 0 || location.pathname === '/';
  const currentUrl = `${location.pathname}${location.search}`;

  const [layers, setLayers] = useState<Layer[]>([]);
  const layersRef = useRef<Layer[]>([]);
  const layerEls = useRef(new Map<string, HTMLDivElement>());
  const tabViewRef = useRef<HTMLDivElement>(null);

  const animToken = useRef(0);
  const startedLayers = useRef(new Set<string>());
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startAt: number;
    lastX: number;
    lastAt: number;
    /** Posição horizontal mais recente do dedo (lida no frame). */
    x: number;
    p: number;
    started: boolean;
  } | null>(null);
  // O dedo emite eventos acima da taxa de quadros: as escritas de estilo do
  // arraste são agrupadas em um único frame.
  const dragFrame = useRef(0);
  const lastDrag = useRef({ px: 0, p: 0 });
  const suppressClick = useRef(false);
  const suppressTimer = useRef(0);

  const commitLayers = (next: Layer[]) => {
    layersRef.current = next;
    setLayers(next);
  };

  const animateFrames = (duration: number, frame: (t: number) => void, done?: () => void) => {
    const my = ++animToken.current;
    if (prefersReducedMotion()) {
      frame(1);
      done?.();
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      if (my !== animToken.current) return;
      const t = Math.min(1, (now - start) / duration);
      frame(EASE_EMPHASIZED(t));
      if (t < 1) requestAnimationFrame(step);
      else done?.();
    };
    requestAnimationFrame(step);
  };

  const belowElement = (): HTMLElement | null => {
    const stack = layersRef.current;
    if (stack.length > 1) {
      const below = stack[stack.length - 2];
      return below ? layerEls.current.get(below.id) ?? null : null;
    }
    return tabViewRef.current;
  };

  const topElement = (): HTMLElement | null => {
    const stack = layersRef.current;
    const top = stack[stack.length - 1];
    return top ? layerEls.current.get(top.id) ?? null : null;
  };

  // O fade é aplicado no conteúdo, não no fundo opaco da camada: assim a
  // página que está por baixo não "vaza" através do texto da que está por
  // cima. O efeito continua visível, mas sem dupla exposição.
  const contentCache = useRef(new WeakMap<HTMLElement, HTMLElement>());
  const contentOf = (el: HTMLElement): HTMLElement => {
    const cached = contentCache.current.get(el);
    if (cached) return cached;
    const content = el.querySelector<HTMLElement>('[data-layer-content]') ?? el;
    contentCache.current.set(el, content);
    return content;
  };

  const layerOpacity = (progress: number): string =>
    (1 - clamp(progress, 0, 1) * LAYER_FADE).toFixed(3);

  const setBehindFx = (el: HTMLElement | null, strength: number) => {
    if (!el) return;
    const s = clamp(strength, 0, 1);
    const scrim = el.querySelector<HTMLElement>('[data-behind-scrim]');
    if (scrim) {
      if (s > 0.001) {
        if (scrim.style.willChange !== 'opacity') scrim.style.willChange = 'opacity';
        scrim.style.opacity = (s * BEHIND_DIM).toFixed(3);
      } else {
        scrim.style.opacity = '0';
        if (scrim.style.willChange) scrim.style.willChange = '';
      }
    }
    // O blur acompanha a cobertura da tela de baixo. Como o filtro é
    // aplicado no próprio subtree (e não no <html>), ele não invalida o
    // resto da árvore e pode ser descartado assim que a animação termina.
    const filter = s > 0.001 && interfaceEffectsEnabled() ? blurFilter(s, BEHIND_BLUR) : '';
    if (filter && el.style.willChange !== 'filter') el.style.willChange = 'filter';
    if (el.style.filter !== filter) el.style.filter = filter;
    if (!filter && el.style.willChange === 'filter') el.style.willChange = '';
  };

  const targetIsReader = (): boolean => {
    const stack = layersRef.current;
    const below = stack.length > 1 ? stack[stack.length - 2] : null;
    return below ? isReaderUrl(below.url) : false;
  };

  const topIsReader = (): boolean => {
    const stack = layersRef.current;
    const top = stack[stack.length - 1];
    return top ? isReaderUrl(top.url) : false;
  };

  const startEnter = (el: HTMLElement) => {
    const width = window.innerWidth || 360;
    const below = belowElement();
    const content = contentOf(el);
    const stack = layersRef.current;
    const top = stack[stack.length - 1];
    const enteringReader = !!top && isReaderUrl(top.url);
    const belowReader = stack.length > 1 && isReaderUrl(stack[stack.length - 2]?.url ?? '');
    // Só a primeira camada troca a navigationBar pela bottomBar. Empilhar
    // uma tela sobre outra não deve piscar a barra de abas.
    const firstLayer = stack.length <= 1;
    stopNavSwapAnimation();
    resetBackPill();
    setNavBackDrag(0);
    el.style.transition = 'none';
    el.style.transform = `translate3d(${width}px, 0, 0)`;
    content.style.opacity = layerOpacity(1);
    content.style.willChange = 'opacity';
    el.style.willChange = 'transform';
    setBehindFx(below, 0);
    if (enteringReader || belowReader) {
      // Entrar/sair do leitor não passa pelo embaralhamento de cartas:
      // a barra inteira desce/sai de baixo (ou sobe/entra de baixo).
      stopBarsHideAnimation();
      const current = getBarsHide();
      if (enteringReader) {
        // Mantém a barra que já estava visível durante a descida; a troca
        // para os controles acontece quando ela já está fora da tela.
        if (Math.abs(current - 1) > 0.001) {
          animateBarsHide(current, 1, ENTER_MS, () => setNavSwap(1));
        } else {
          setNavSwap(1);
        }
      } else {
        setNavSwap(1);
        if (Math.abs(current) > 0.001) animateBarsHide(current, 0, EXIT_MS);
      }
    } else {
      setBarsHide(0);
      if (firstLayer) animateNavSwap(0, 1, ENTER_MS);
      else setNavSwap(1);
    }
    animateFrames(
      ENTER_MS,
      (t) => {
        el.style.transform = `translate3d(${(1 - t) * width}px, 0, 0)`;
        content.style.opacity = layerOpacity(1 - t);
        setBehindFx(below, t);
      },
      () => {
        el.style.transform = 'translate3d(0, 0, 0)';
        content.style.opacity = '';
        content.style.willChange = '';
        el.style.willChange = '';
        setBehindFx(below, 0);
      },
    );
  };

  const startCancel = (el: HTMLElement, fromPx: number) => {
    const width = window.innerWidth || 360;
    const below = belowElement();
    const content = contentOf(el);
    const fromP = clamp(fromPx / width, 0, 1);
    const topReader = topIsReader();
    const hideNow = getBarsHide();
    stopNavSwapAnimation();
    resetBackPill();
    content.style.opacity = layerOpacity(fromP);
    content.style.willChange = 'opacity';
    el.style.willChange = 'transform';
    if (topReader) {
      // A tela que permanece é o leitor: esconde de novo e troca para a
      // bottomBar quando a barra já estiver fora da tela.
      stopBarsHideAnimation();
      animateBarsHide(hideNow, 1, CANCEL_MS, () => setNavSwap(1));
    } else if (hideNow > 0.001) {
      // A tela que permanece é normal (o arraste tinha ido em direção ao
      // leitor): a barra volta a subir.
      stopBarsHideAnimation();
      setNavSwap(1);
      animateBarsHide(hideNow, 0, CANCEL_MS);
    } else if (layersRef.current.length > 1) {
      setNavSwap(1);
    } else {
      animateNavSwap(1 - fromP, 1, CANCEL_MS);
    }
    animateFrames(
      CANCEL_MS,
      (t) => {
        const px = fromPx * (1 - t);
        const p = fromP * (1 - t);
        el.style.transform = `translate3d(${px}px, 0, 0)`;
        content.style.opacity = layerOpacity(p);
        setBehindFx(below, 1 - p);
      },
      () => {
        el.style.transform = 'translate3d(0, 0, 0)';
        content.style.opacity = '';
        content.style.willChange = '';
        el.style.willChange = '';
        setBehindFx(below, 0);
      },
    );
  };

  const startExit = (el: HTMLElement, onDone: () => void) => {
    const width = window.innerWidth || 360;
    const below = belowElement();
    const content = contentOf(el);
    const drag = lastDrag.current;
    lastDrag.current = { px: 0, p: 0 };
    const fromPx = drag.px;
    const fromP = drag.p;
    const stack = layersRef.current;
    const topReader = !!stack[stack.length - 1] && isReaderUrl(stack[stack.length - 1]!.url);
    const belowReader = stack.length > 1 && isReaderUrl(stack[stack.length - 2]?.url ?? '');
    const leavesLayer = stack.length > 1;
    const hideNow = getBarsHide();
    stopNavSwapAnimation();
    resetBackPill();
    content.style.opacity = layerOpacity(fromP);
    content.style.willChange = 'opacity';
    el.style.willChange = 'transform';
    setBehindFx(below, 1 - fromP);
    if (topReader || belowReader) {
      // Transição de/para o leitor: apenas a barra inteira sobe ou desce,
      // sincronizada com o arraste. Sem embaralhamento de cartas.
      stopBarsHideAnimation();
      setNavSwap(1);
      if (topReader && !belowReader) {
        // A tela de destino é uma tela normal. Deixa a barra correta pronta
        // por trás e sobe de baixo conforme a camada sai.
        setNavSwap(leavesLayer ? 1 : 0);
        animateBarsHide(hideNow, 0, EXIT_MS);
      } else if (!topReader && belowReader) {
        animateBarsHide(hideNow, 1, EXIT_MS);
      } else {
        setBarsHide(1);
      }
    } else if (leavesLayer) {
      // Voltar de uma camada empilhada mantém a bottomBar; apenas a última
      // camada devolve a navigationBar.
      setNavSwap(1);
    } else {
      animateNavSwap(1 - fromP, 0, EXIT_MS);
    }
    animateFrames(
      EXIT_MS,
      (t) => {
        const px = fromPx + (width - fromPx) * t;
        const p = fromP + (1 - fromP) * t;
        el.style.transform = `translate3d(${px}px, 0, 0)`;
        content.style.opacity = layerOpacity(p);
        setBehindFx(below, 1 - p);
      },
      () => {
        el.style.transform = `translate3d(${width}px, 0, 0)`;
        content.style.opacity = '';
        content.style.willChange = '';
        el.style.willChange = '';
        setBehindFx(below, 0);
        resetBackPill();
        onDone();
      },
    );
  };

  const exitTop = (onDone: () => void) => {
    const el = topElement();
    if (!el) {
      onDone();
      return;
    }
    startExit(el, onDone);
  };

  // Inicializa a aba visível atrás (deep link) e a barra correta.
  const inited = useRef(false);
  useLayoutEffect(() => {
    if (inited.current) return;
    inited.current = true;
    const behind = tabBehind(location.pathname);
    const initial = tab >= 0 ? tab : behind >= 0 ? behind : 0;
    useTabMotion.getState().initIndex(initial);
    setNavSwap(isTab ? 0 : 1);
    stopBarsHideAnimation();
    setBarsHide(isTab ? 0 : isReaderUrl(currentUrl) ? 1 : 0);
    if (isTab) resetBackPill();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mantém a aba da URL em sincronia (trocas animadas).
  useLayoutEffect(() => {
    if (tab >= 0) useTabMotion.getState().setIndex(tab);
  }, [tab]);

  // Sincroniza a pilha de telas sobrepostas com a URL.
  useLayoutEffect(() => {
    if (isTab) {
      if (layersRef.current.length > 0) {
        exitTop(() => commitLayers([]));
      }
      return;
    }
    const stack = layersRef.current;
    const top = stack[stack.length - 1];
    if (top?.id === location.key && top.url === currentUrl) return;

    // Troca de capítulo (replace): não desliza, troca o conteúdo no lugar.
    if (top && navigationType === 'REPLACE' && routePattern(top.url) === routePattern(currentUrl)) {
      commitLayers([
        ...stack.slice(0, -1),
        { id: location.key, url: currentUrl, location, phase: 'idle' },
      ]);
      return;
    }

    if (navigationType === 'POP') {
      let target = -1;
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i]?.url === currentUrl) {
          target = i;
          break;
        }
      }
      if (target >= 0 && target < stack.length - 1) {
        exitTop(() => commitLayers(layersRef.current.slice(0, target + 1)));
        return;
      }
    }

    const next: Layer[] = [...stack, { id: location.key, url: currentUrl, location, phase: 'enter' }];
    // A pilha completa fica em memória (para o POP achar o destino), mas
    // apenas as duas últimas camadas são renderizadas por vez.
    commitLayers(next.slice(-20));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key, currentUrl]);

  // Dispara a animação de entrada da camada recém-adicionada. O phase fica
  // em 'enter' só como marcador; não o alteramos depois para não re-renderizar
  // a pilha inteira no primeiro frame da animação.
  useLayoutEffect(() => {
    const top = layers[layers.length - 1];
    if (!top || top.phase !== 'enter' || startedLayers.current.has(top.id)) return;
    const el = layerEls.current.get(top.id);
    if (!el) return;
    startedLayers.current.add(top.id);
    startEnter(el);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layers]);

  // A barra (embaixo ou no trilho lateral) pertence à tela atual: sempre que a
  // tela de cima NÃO é o leitor, o --bars-hide volta a zero. Sem isso, voltar
  // de uma pilha que tinha o leitor embaixo (ex.: leitura → Ajustes → aba)
  // deixava a barra escondida para sempre. Durante um gesto o valor é escrito
  // pelo próprio arraste e não é sobrescrito aqui.
  useLayoutEffect(() => {
    const top = layers[layers.length - 1];
    const topIsReader = top ? isReaderUrl(top.url) : false;
    if (topIsReader || dragRef.current?.started) return;
    if (getBarsHide() <= 0.001) return;
    stopBarsHideAnimation();
    setBarsHide(0);
  }, [layers, isTab]);

  const markSuppressClick = () => {
    suppressClick.current = true;
    window.clearTimeout(suppressTimer.current);
    suppressTimer.current = window.setTimeout(() => { suppressClick.current = false; }, 350);
  };

  // Voltar arrastando para a direita em qualquer ponto da tela interna.
  // A captura só acontece depois do limiar: toques, botões e rolagem vertical
  // continuam funcionando normalmente.
  const onSwipeDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!screenGesturesEnabled()) return;
    if (layersRef.current.length === 0) return;
    if (location.pathname.startsWith('/chapter/') && useReaderUiStore.getState().fullscreen) return;
    if (dragRef.current) return;
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest?.(SWIPE_IGNORE)) return;
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startAt: performance.now(),
      lastX: e.clientX,
      lastAt: performance.now(),
      x: e.clientX,
      p: 0,
      started: false,
    };
  };

  /** Escreve o estado do arraste uma única vez por frame. */
  const applyDragFrame = () => {
    dragFrame.current = 0;
    const drag = dragRef.current;
    if (!drag || !drag.started) return;
    const width = window.innerWidth || 360;
    const el = topElement();
    if (!el) return;
    const content = contentOf(el);
    if (!el.style.willChange) el.style.willChange = 'transform';
    if (content.style.willChange !== 'opacity') content.style.willChange = 'opacity';
    const px = clamp(drag.x - drag.startX, 0, width);
    const p = px / width;
    drag.p = p;
    lastDrag.current = { px, p };
    el.style.transition = 'none';
    el.style.transform = `translate3d(${px}px, 0, 0)`;
    content.style.opacity = layerOpacity(p);
    const topReader = topIsReader();
    const behindReader = targetIsReader();
    const stackLen = layersRef.current.length;
    if (topReader && behindReader) {
      setNavSwap(1);
      setBarsHide(1);
    } else if (topReader) {
      // A tela de cima é o leitor e a de baixo é normal: a barra sobe
      // de baixo acompanhando o dedo.
      setNavSwap(stackLen > 1 ? 1 : 0);
      setBarsHide(1 - p);
    } else if (behindReader) {
      // Voltando para o leitor: a barra desce acompanhando o dedo.
      setNavSwap(1);
      setBarsHide(p);
    } else {
      setBarsHide(0);
      setNavSwap(stackLen > 1 ? 1 : 1 - p);
    }
    setBehindFx(belowElement(), 1 - p);
    setBackPill(p, p > 0.025);
    setNavBackDrag(p);
  };

  /** Aplica agora o último movimento pendente (usado ao soltar o dedo). */
  const flushDragFrame = () => {
    if (dragFrame.current) {
      cancelAnimationFrame(dragFrame.current);
      dragFrame.current = 0;
    }
    applyDragFrame();
  };

  const onSwipeMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (!screenGesturesEnabled()) {
      dragRef.current = null;
      if (drag.started) {
        const el = topElement();
        if (el) startCancel(el, drag.p * (window.innerWidth || 360));
      }
      return;
    }
    drag.x = e.clientX;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.started) {
      if (location.pathname.startsWith('/chapter/') && useReaderUiStore.getState().fullscreen) {
        dragRef.current = null;
        return;
      }
      // Movimento vertical: deixa a rolagem nativa seguir normalmente.
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
        dragRef.current = null;
        return;
      }
      // O gesto de voltar é só para a direita. Um arraste para a esquerda
      // pode ser conteúdo horizontal e não deve ser capturado.
      if (dx < 0) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) dragRef.current = null;
        return;
      }
      if (dx < 10 || dx <= Math.abs(dy)) return;
      drag.started = true;
      // Só interrompe animações quando o gesto realmente começou.
      animToken.current++;
      stopNavSwapAnimation();
      stopBarsHideAnimation();
      resetBackPill();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch { /* WebView antigo */ }
    }

    drag.lastX = e.clientX;
    drag.lastAt = performance.now();
    e.preventDefault();
    if (!dragFrame.current) dragFrame.current = requestAnimationFrame(applyDragFrame);
  };

  const onSwipeCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (drag.started) flushDragFrame();
    dragRef.current = null;
    if (!drag.started) return;
    markSuppressClick();
    resetBackPill();
    const el = topElement();
    if (el) startCancel(el, drag.p * (window.innerWidth || 360));
  };

  const onSwipeUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (drag.started) flushDragFrame();
    dragRef.current = null;
    if (!drag.started) return;
    const width = window.innerWidth || 360;
    // Sem atalho por velocidade: o gesto só conclui depois de 25% da
    // largura. Abaixo disso a tela volta como ímã, com a mesma animação.
    const commit = drag.p >= 0.25;
    markSuppressClick();
    // Gesto concluído: a barra de ações fica recolhida até a rota trocar
    // (sem reabrir no intervalo); gesto cancelado: volta suave.
    resetBackPill(commit);
    if (commit) {
      lastDrag.current = { px: drag.p * width, p: drag.p };
      navigate(-1);
    } else {
      const el = topElement();
      if (el) startCancel(el, drag.p * width);
    }
    e.preventDefault();
  };

  const visibleLayers = layers.slice(-2);

  return (
    <div
      className="relative h-full w-full touch-pan-y-pinch overscroll-x-none overflow-hidden bg-background"
      onPointerDownCapture={onSwipeDown}
      onPointerMoveCapture={onSwipeMove}
      onPointerUpCapture={onSwipeUp}
      onPointerCancelCapture={onSwipeCancel}
      onClickCapture={(e) => {
        if (suppressClick.current) {
          suppressClick.current = false;
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      <div ref={tabViewRef} data-tab-view className="absolute inset-0 z-0">
        <MainTabView interactive={isTab && layers.length === 0} />
        <div
          data-behind-scrim
          aria-hidden
          className="pointer-events-none absolute inset-0 z-50 bg-black opacity-0"
        />
      </div>

      {visibleLayers.map((layer, i) => (
        <div
          key={layer.id}
          ref={(el) => {
            if (el) layerEls.current.set(layer.id, el);
            else layerEls.current.delete(layer.id);
          }}
          data-nav-layer
          className="absolute inset-0 z-30 overflow-hidden bg-background shadow-[-12px_0_32px_rgb(0_0_0/0.14)]"
        >
          <div data-layer-content className="h-full w-full">
            <ScreenScroller active={i === visibleLayers.length - 1}>
              <LayerScreen location={layer.location} />
            </ScreenScroller>
          </div>
          <div
            data-behind-scrim
            aria-hidden
            className="pointer-events-none absolute inset-0 z-50 bg-black opacity-0"
          />
        </div>
      ))}

      <div ref={registerBackPill} className="back-pill" aria-hidden>
        <ArrowLeft size={18} strokeWidth={2.6} />
        <span>{t('nav.back')}</span>
      </div>
    </div>
  );
}
