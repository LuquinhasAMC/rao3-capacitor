import { useCallback, useLayoutEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { LibraryPage } from '../pages/LibraryPage';
import { SearchPage } from '../pages/SearchPage';
import { SettingsHub } from '../pages/SettingsHub';
import { ScreenScroller } from './screen-scroll';
import { useTabMotion } from './tab-motion';
import { TAB_PATHS } from '../routes';
import { lightHaptic } from '../lib/haptics';
import { interfaceEffectsEnabled, screenGesturesEnabled } from '../store/useSettingsStore';
import { blurFilter } from './blur';

const TAB_ELEMENTS = [<LibraryPage key="library" />, <SearchPage key="search" />, <SettingsHub key="settings" />];

// Profundidade das abas: a tela que entra/sai ganha um blur e um leve fade.
// Os valores ficam baixos e só são aplicados durante o movimento; em repouso
// os filtros são removidos para não manter três telas comprimidas na GPU.
const TAB_BLUR = 4;
const TAB_FADE = 0.18;

function applyPanelFx(panel: HTMLDivElement, distance: number): void {
  const filter = blurFilter(distance, TAB_BLUR);
  const opacity = (1 - distance * TAB_FADE).toFixed(2);
  if (filter && panel.style.willChange !== 'filter, opacity') panel.style.willChange = 'filter, opacity';
  if (panel.style.filter !== filter) panel.style.filter = filter;
  if (panel.style.opacity !== opacity) panel.style.opacity = opacity;
}

// O arraste de troca de aba começa em qualquer ponto do conteúdo. Só não
// começa em controles que usam o gesto horizontal para outra coisa.
const SWIPE_IGNORE = 'input, textarea, select, [contenteditable="true"], [role="slider"], [role="tab"], [data-no-tab-swipe]';

type Gesture = {
  current: number;
  target: number;
  direction: -1 | 1;
  startX: number;
  startY: number;
  startAt: number;
  lastX: number;
  lastAt: number;
  progress: number;
  pointerId: number;
  started: boolean;
};

function clamp01(n: number): number {
  return n < 0 ? 0 : n > 1 ? 1 : n;
}

function clearPanelFx(panel: HTMLDivElement): void {
  if (panel.style.filter) panel.style.filter = '';
  if (panel.style.opacity) panel.style.opacity = '';
  if (panel.style.willChange) panel.style.willChange = '';
}

export function MainTabView({ interactive }: { interactive: boolean }) {
  const navigate = useNavigate();
  const stripRef = useRef<HTMLDivElement>(null);
  const panelRefs = useRef<Array<HTMLDivElement | null>>([]);
  const stripMoving = useRef(false);
  const directLayout = useRef<{ from: number; to: number; dir: -1 | 1 } | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const suppressClick = useRef(false);
  const suppressTimer = useRef(0);
  // O dedo emite eventos acima da taxa de quadros do aparelho. Agrupar as
  // atualizações em um requestAnimationFrame evita reescrever o estilo dos
  // três painéis várias vezes no mesmo frame.
  const dragFrame = useRef(0);
  const pendingProgress = useRef<number | null>(null);
  const displayed = useTabMotion((s) => {
    if (s.direct && s.phase !== 'idle') return Math.round(s.to);
    const offset = s.from + (s.to - s.from) * s.progress;
    return Math.min(TAB_ELEMENTS.length - 1, Math.max(0, Math.round(offset)));
  });

  // A faixa inteira anda em um único transform. O blur/fade é escrito
  // diretamente em cada painel durante o gesto, sem re-render do React.
  const applyMotion = useCallback(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const s = useTabMotion.getState();
    const offset = s.from + (s.to - s.from) * s.progress;
    const direct = s.direct && s.phase !== 'idle';
    const moving = s.phase !== 'idle';

    if (!direct && directLayout.current) {
      // Volta ao layout normal depois de um salto não adjacente.
      directLayout.current = null;
      panelRefs.current.forEach((panel, i) => {
        if (!panel) return;
        panel.style.visibility = '';
        panel.style.transform = '';
        panel.style.left = `${i * 100}%`;
      });
    }

    if (direct) {
      // Em vez de atravessar a tela do meio, coloca origem e destino lado a
      // lado na posição da origem e anima as duas. Ao terminar, a faixa salta
      // para o índice real — visualmente é o mesmo frame.
      const from = Math.round(s.from);
      const to = Math.round(s.to);
      const dir: -1 | 1 = to > from ? 1 : -1;
      directLayout.current = { from, to, dir };
      strip.style.transform = `translate3d(${-from * 100}%, 0, 0)`;
      if (moving !== stripMoving.current) {
        strip.style.willChange = moving ? 'transform' : '';
        stripMoving.current = moving;
      }
      panelRefs.current.forEach((panel, i) => {
        if (!panel) return;
        if (i !== from && i !== to) {
          panel.style.visibility = 'hidden';
          panel.style.transform = '';
          clearPanelFx(panel);
          return;
        }
        panel.style.visibility = '';
        panel.style.left = `${from * 100}%`;
        const distance = i === from ? s.progress : 1 - s.progress;
        const sign = i === from ? -dir : dir;
        panel.style.transform = `translate3d(${(sign * distance * 100).toFixed(3)}%, 0, 0)`;
        if (!interfaceEffectsEnabled() || distance < 0.001) {
          clearPanelFx(panel);
          return;
        }
        applyPanelFx(panel, distance);
      });
      return;
    }

    strip.style.transform = `translate3d(${-(offset * 100)}%, 0, 0)`;
    if (moving !== stripMoving.current) {
      strip.style.willChange = moving ? 'transform' : '';
      stripMoving.current = moving;
    }
    if (!moving) {
      for (const panel of panelRefs.current) {
        if (panel) clearPanelFx(panel);
      }
      return;
    }
    if (!interfaceEffectsEnabled()) {
      for (const panel of panelRefs.current) {
        if (panel) clearPanelFx(panel);
      }
      return;
    }
    panelRefs.current.forEach((panel, i) => {
      if (!panel) return;
      const distance = Math.abs(offset - i);
      // Fora da janela visível (|distância| >= 1) não há efeito a mostrar.
      // Não criar uma superfície filtrada de tela cheia à toa.
      if (distance >= 1 || distance < 0.001) {
        clearPanelFx(panel);
        return;
      }
      applyPanelFx(panel, distance);
    });
  }, []);

  useLayoutEffect(() => {
    applyMotion();
    return useTabMotion.subscribe(applyMotion);
  }, [applyMotion]);

  // Reaplica o layout direto depois de qualquer render do React, que pode
  // restaurar o `left` declarativo dos painéis no meio do salto.
  useLayoutEffect(() => {
    applyMotion();
  });

  const markSuppressClick = () => {
    suppressClick.current = true;
    window.clearTimeout(suppressTimer.current);
    suppressTimer.current = window.setTimeout(() => { suppressClick.current = false; }, 350);
  };

  const scheduleDrag = () => {
    if (dragFrame.current) return;
    dragFrame.current = requestAnimationFrame(() => {
      dragFrame.current = 0;
      const progress = pendingProgress.current;
      pendingProgress.current = null;
      if (progress !== null) useTabMotion.getState().drag(progress);
    });
  };

  /** Aplica agora o último movimento pendente (usado ao soltar o dedo). */
  const flushDrag = () => {
    if (dragFrame.current) {
      cancelAnimationFrame(dragFrame.current);
      dragFrame.current = 0;
    }
    const progress = pendingProgress.current;
    pendingProgress.current = null;
    if (progress !== null) useTabMotion.getState().drag(progress);
  };

  const onSwipeDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || !screenGesturesEnabled() || gesture.current) return;
    const state = useTabMotion.getState();
    if (state.phase !== 'idle') return;
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest?.(SWIPE_IGNORE)) return;
    const current = Math.min(
      TAB_ELEMENTS.length - 1,
      Math.max(0, Math.round(state.from + (state.to - state.from) * state.progress)),
    );
    // Não captura nem previne ainda: um toque continua chegando ao conteúdo.
    gesture.current = {
      current,
      target: current,
      direction: 1,
      startX: e.clientX,
      startY: e.clientY,
      startAt: performance.now(),
      lastX: e.clientX,
      lastAt: performance.now(),
      progress: 0,
      pointerId: e.pointerId,
      started: false,
    };
  };

  const onSwipeMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || e.pointerId !== g.pointerId) return;
    if (!screenGesturesEnabled()) {
      gesture.current = null;
      if (g.started) useTabMotion.getState().endDrag(false);
      return;
    }
    const now = performance.now();
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (!g.started) {
      // Deixa a rolagem vertical assumir quando o movimento é vertical.
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
        gesture.current = null;
        return;
      }
      if (Math.abs(dx) < 10 || Math.abs(dx) <= Math.abs(dy)) return;
      // Esquerda → próxima aba; direita → aba anterior.
      const direction: -1 | 1 = dx < 0 ? 1 : -1;
      const target = g.current + direction;
      if (target < 0 || target >= TAB_ELEMENTS.length) {
        gesture.current = null;
        return;
      }
      g.direction = direction;
      g.target = target;
      g.started = true;
      useTabMotion.getState().beginDrag(g.target);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch { /* WebView antigo */ }
    }
    const width = window.innerWidth || 360;
    g.progress = clamp01(Math.abs(dx) / (width * 0.92));
    g.lastX = e.clientX;
    g.lastAt = now;
    pendingProgress.current = g.progress;
    scheduleDrag();
    e.preventDefault();
  };

  const onSwipeUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || e.pointerId !== g.pointerId) return;
    gesture.current = null;
    if (!g.started) return;
    const now = performance.now();
    const width = window.innerWidth || 360;
    const dt = Math.max(1, now - g.lastAt);
    const velocity = Math.abs(g.lastX - g.startX) / width / (dt / 1000);
    const commit = g.progress > 0.3 || velocity > 1.1;
    markSuppressClick();
    if (commit) void lightHaptic();
    flushDrag();
    useTabMotion.getState().endDrag(commit);
    if (commit) navigate(TAB_PATHS[g.target] ?? TAB_PATHS[displayed]!, { replace: false });
    e.preventDefault();
  };

  const onSwipeCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || e.pointerId !== g.pointerId) return;
    gesture.current = null;
    if (g.started) {
      markSuppressClick();
      flushDrag();
      useTabMotion.getState().endDrag(false);
    }
  };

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
      <div
        ref={stripRef}
        className="absolute inset-0 flex h-full w-full"
        style={{ transition: 'none' }}
      >
        {TAB_ELEMENTS.map((element, i) => (
          <div
            key={i}
            data-tab-panel
            ref={(el) => {
              panelRefs.current[i] = el;
            }}
            className="absolute inset-y-0 w-full"
            style={{ left: `${i * 100}%` }}
            aria-hidden={i !== displayed}
            inert={i !== displayed ? true : undefined}
          >
            <ScreenScroller active={i === displayed && interactive}>{element}</ScreenScroller>
          </div>
        ))}
      </div>
    </div>
  );
}
