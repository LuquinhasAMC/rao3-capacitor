import { create } from 'zustand';
import { interfaceEffectsEnabled } from '../store/useSettingsStore';
import { EASE_EMPHASIZED } from './easing';

const DURATION = 320;

function clamp01(n: number): number {
  return n < 0 ? 0 : n > 1 ? 1 : n;
}

let raf = 0;
let token = 0;

function animateProgress(
  fromP: number,
  toP: number,
  duration: number,
  onFrame: (p: number) => void,
  onDone: () => void,
): void {
  cancelAnimationFrame(raf);
  const my = ++token;
  if (!interfaceEffectsEnabled()) {
    onFrame(toP);
    onDone();
    return;
  }
  const start = performance.now();
  const step = (now: number) => {
    if (my !== token) return;
    const t = Math.min(1, (now - start) / duration);
    onFrame(fromP + (toP - fromP) * EASE_EMPHASIZED(t));
    if (t < 1) raf = requestAnimationFrame(step);
    else onDone();
  };
  raf = requestAnimationFrame(step);
}

interface TabMotionState {
  /** Índice (possivelmente fracionário) de onde a faixa partiu. */
  from: number;
  /** Índice de destino. */
  to: number;
  /** 0..1 do caminho from → to. */
  progress: number;
  phase: 'idle' | 'anim' | 'drag';
  /**
   * Salto direto entre abas não vizinhas (ex.: Biblioteca ↔ Ajustes).
   * A faixa não atravessa a aba do meio: as duas telas envolvidas deslizam
   * lado a lado e, no fim, a faixa salta para o índice de destino.
   */
  direct: boolean;
  initIndex: (index: number) => void;
  setIndex: (index: number) => void;
  beginDrag: (target: number) => void;
  /** Troca o alvo sem perder o deslocamento já percorrido (dedo mudou de aba). */
  retarget: (target: number) => void;
  drag: (progress: number) => void;
  endDrag: (commit: boolean) => void;
  displayed: () => number;
}

export const useTabMotion = create<TabMotionState>((set, get) => ({
  from: 0,
  to: 0,
  progress: 0,
  phase: 'idle',
  direct: false,
  displayed: () => {
    const s = get();
    return s.from + (s.to - s.from) * s.progress;
  },
  initIndex: (index) => {
    cancelAnimationFrame(raf);
    token++;
    set({ from: index, to: index, progress: 0, phase: 'idle', direct: false });
  },
  setIndex: (index) => {
    const s = get();
    const current = s.from + (s.to - s.from) * s.progress;
    if (s.phase === 'idle' && Math.round(current) === index && !s.direct) return;
    if (s.phase === 'anim' && s.to === index && !s.direct) return;
    const direct = s.phase === 'idle' && Math.abs(index - current) > 1.01;
    if (!interfaceEffectsEnabled()) {
      cancelAnimationFrame(raf);
      token++;
      set({ from: index, to: index, progress: 0, phase: 'idle', direct: false });
      return;
    }
    set({ from: current, to: index, progress: 0, phase: 'anim', direct });
    animateProgress(
      0,
      1,
      DURATION,
      (p) => set({ progress: p }),
      () => set({ from: index, to: index, progress: 0, phase: 'idle', direct: false }),
    );
  },
  beginDrag: (target) => {
    cancelAnimationFrame(raf);
    token++;
    const s = get();
    const current = s.from + (s.to - s.from) * s.progress;
    set({ from: current, to: target, progress: 0, phase: 'drag', direct: false });
  },
  retarget: (target) => {
    const s = get();
    if (s.phase !== 'drag') return;
    const current = s.from + (s.to - s.from) * s.progress;
    if (target === s.from) {
      set({ to: target, progress: 0 });
      return;
    }
    set({ to: target, progress: clamp01((current - s.from) / (target - s.from)) });
  },
  drag: (progress) => {
    if (get().phase !== 'drag') return;
    set({ progress: clamp01(progress) });
  },
  endDrag: (commit) => {
    const s = get();
    if (s.phase !== 'drag') return;
    const toP = commit ? 1 : 0;
    const startP = s.progress;
    set({ phase: 'anim' });
    animateProgress(
      startP,
      toP,
      220,
      (p) => set({ progress: p }),
      () => {
        if (commit) set({ from: s.to, to: s.to, progress: 0, phase: 'idle', direct: false });
        else set({ from: s.from, to: s.from, progress: 0, phase: 'idle', direct: false });
      },
    );
  },
}));
