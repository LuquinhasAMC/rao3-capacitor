/**
 * Variáveis de movimento compartilhadas entre a pilha de telas e a barra
 * inferior. São escritas direto nos dois únicos elementos que as usam
 * (a barra e a pílula de voltar) em vez de no <html>. Mudar uma variável no
 * <html> invalida o estilo de toda a árvore; aqui a invalidação fica restrita
 * a alguns poucos nós, o que é importante durante gestos de 60 fps.
 *
 * --nav-swap: 0 = navigationBar (abas), 1 = bottomBar (telas internas)
 * --bar-y / --bar-tilt: curva de entrada da bottomBar (sobe, inclina e assenta)
 * --back-p: 0..1 do gesto de voltar
 * --back-pill: 0..1 de visibilidade da pílula "Voltar"
 * --bars-hide: 0..1 da barra inferior inteira saindo/entrando de baixo.
 *   Usado quando a tela de destino não tem navigationBar nem bottomBar
 *   (leitura). Diferente do --nav-swap, não há embaralhamento de cartas.
 */

import { interfaceEffectsEnabled } from '../store/useSettingsStore';
import { EASE_SOFT } from './easing';

let motionEl: HTMLElement | null = null;
let backPillEl: HTMLElement | null = null;

let navSwapValue = 0;
let barsHideValue = 0;
let backProgress = 0;
let backPillVisible = false;
let backPillHiding = false;
let backPillAnim: Animation | null = null;
let backPillLabelAnims: Animation[] = [];
let backPillAnimToken = 0;

let raf = 0;
let token = 0;
let hideRaf = 0;
let hideToken = 0;

// Progresso do gesto de voltar (0..1) exposto à barra inferior para a barra
// de ações da tela recolher junto com o dedo, sem atraso.
let navBackDrag = 0;
let backDragRaf = 0;
let backDragToken = 0;

export function prefersReducedMotion(): boolean {
  if (!interfaceEffectsEnabled()) return true;
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function cancelBackPillAnimation(): void {
  backPillAnimToken++;
  backPillAnim?.cancel();
  backPillAnim = null;
  backPillLabelAnims.forEach((a) => a.cancel());
  backPillLabelAnims = [];
  backPillHiding = false;
  if (backPillEl) {
    backPillEl.style.willChange = '';
    backPillEl.style.left = '';
    backPillEl.style.width = '';
  }
}

// Última combinação escrita: quando o valor não muda (fim de animação, dedo
// parado), não há motivo para invalidar o estilo da barra de novo.
let lastNavSwapKey = '';
let lastBarsHide = -1;

function applyNavSwap(): void {
  if (!motionEl) return;
  const s = navSwapValue;
  const eased = EASE_SOFT(s);
  // A barra que entra sobe além do destino e desce assentando.
  const y = (1 - eased) * 110 - Math.sin(Math.PI * s) * 18;
  const tilt = -4 * Math.sin(Math.PI * s);
  const mainY = s * 34;
  const mainTilt = 2.5 * Math.sin(Math.PI * s);
  // Trilho lateral: a mesma entrada/saída de cartões, no eixo horizontal e em
  // px. O cartão do trilho é muito mais alto que a barra inferior, então os
  // percentuais da barra (110% / 34%) virariam centenas de pixels; 68px é o
  // mesmo curso de 110% da barra (110% de 62px).
  const railX = -((1 - eased) * 68 - Math.sin(Math.PI * s) * 14);
  const railMainX = -(s * 24);
  const key = `${s.toFixed(4)}|${y.toFixed(2)}|${tilt.toFixed(2)}|${mainY.toFixed(2)}|${mainTilt.toFixed(2)}|${railX.toFixed(2)}|${railMainX.toFixed(2)}`;
  if (key === lastNavSwapKey) return;
  lastNavSwapKey = key;
  motionEl.style.setProperty('--nav-swap', s.toFixed(4));
  motionEl.style.setProperty('--bar-y', `${y.toFixed(2)}%`);
  motionEl.style.setProperty('--bar-tilt', `${tilt.toFixed(2)}deg`);
  motionEl.style.setProperty('--mainbar-y', `${mainY.toFixed(2)}%`);
  motionEl.style.setProperty('--mainbar-tilt', `${mainTilt.toFixed(2)}deg`);
  motionEl.style.setProperty('--rail-bar-x', `${railX.toFixed(2)}px`);
  motionEl.style.setProperty('--rail-main-x', `${railMainX.toFixed(2)}px`);
}

function applyBarsHide(): void {
  if (!motionEl) return;
  if (barsHideValue === lastBarsHide) return;
  lastBarsHide = barsHideValue;
  motionEl.style.setProperty('--bars-hide', barsHideValue.toFixed(4));
}

function applyBackPill(): void {
  if (!backPillEl) return;
  backPillEl.style.setProperty('--back-p', backProgress.toFixed(4));
  backPillEl.style.setProperty('--back-pill', backPillVisible || backPillHiding ? '1' : '0');
}

function applyNavBackDrag(): void {
  if (motionEl) motionEl.style.setProperty('--nav-back-drag', navBackDrag.toFixed(4));
}

/** Progresso do gesto de voltar (0..1). Lido pela barra para saber se o
 *  fechamento atual veio do arraste (a barra já está recolhida). */
export function getNavBackDrag(): number {
  return navBackDrag;
}

/** Progresso do gesto de voltar, escrito no subtree das barras. */
export function setNavBackDrag(value: number): void {
  cancelAnimationFrame(backDragRaf);
  backDragToken++;
  const v = Math.max(0, Math.min(1, value));
  if (v === navBackDrag) return;
  navBackDrag = v;
  applyNavBackDrag();
}

/** Devolve a barra de ações quando o gesto é cancelado (curva de ímã). */
export function resetNavBackDrag(): void {
  if (navBackDrag <= 0.001) return;
  cancelAnimationFrame(backDragRaf);
  const my = ++backDragToken;
  if (prefersReducedMotion()) {
    navBackDrag = 0;
    applyNavBackDrag();
    return;
  }
  const from = navBackDrag;
  const start = performance.now();
  const step = (now: number) => {
    if (my !== backDragToken) return;
    const t = Math.min(1, (now - start) / 220);
    navBackDrag = from * (1 - EASE_SOFT(t));
    if (navBackDrag < 0.001 && t < 1) navBackDrag = 0;
    applyNavBackDrag();
    if (t < 1) backDragRaf = requestAnimationFrame(step);
  };
  backDragRaf = requestAnimationFrame(step);
}

/** Registra o subtree pequeno que contém as duas barras inferiores. */
export function registerNavMotion(el: HTMLElement | null): void {
  motionEl = el;
  lastNavSwapKey = '';
  lastBarsHide = -1;
  if (!el) return;
  applyNavSwap();
  applyBarsHide();
  applyNavBackDrag();
}

/** Registra a pílula de voltar; as variáveis ficam restritas a ela. */
export function registerBackPill(el: HTMLElement | null): void {
  if (backPillEl !== el) cancelBackPillAnimation();
  backPillEl = el;
  applyBackPill();
}

export function setNavSwap(value: number, animatePill = false): void {
  const s = Math.max(0, Math.min(1, value));
  navSwapValue = s;
  applyNavSwap();
  if (!animatePill && s === 0) resetBackPill();
}

export function animateNavSwap(from: number, to: number, duration: number, onDone?: () => void): void {
  cancelAnimationFrame(raf);
  token++;
  if (prefersReducedMotion()) {
    setNavSwap(to);
    onDone?.();
    return;
  }
  const my = token;
  const dur = Math.max(1, duration);
  const start = performance.now();
  const step = (now: number) => {
    if (my !== token) return;
    const t = Math.min(1, (now - start) / dur);
    setNavSwap(from + (to - from) * EASE_SOFT(t));
    if (t < 1) raf = requestAnimationFrame(step);
    else onDone?.();
  };
  raf = requestAnimationFrame(step);
}

export function stopNavSwapAnimation(): void {
  cancelAnimationFrame(raf);
  token++;
}

export function setBackPill(progress: number, visible: boolean): void {
  if (backPillHiding) cancelBackPillAnimation();
  else if (backPillLabelAnims.length > 0) {
    backPillLabelAnims.forEach((a) => a.cancel());
    backPillLabelAnims = [];
  }
  backProgress = Math.max(0, Math.min(1, progress));
  backPillVisible = visible;
  applyBackPill();
}

export function resetBackPill(keepActionBarCollapsed = false): void {
  // No gesto concluído a barra de ações já recolheu com o dedo e some quando
  // a rota troca; trazê-la de volta aqui faria a pílula reabrir antes de sair.
  if (!keepActionBarCollapsed) resetNavBackDrag();
  if (backPillHiding) return;
  const wasVisible = backPillVisible;
  backPillVisible = false;
  const el = backPillEl;
  if (!wasVisible || !el || prefersReducedMotion()) {
    backProgress = 0;
    applyBackPill();
    return;
  }
  const rect = el.getBoundingClientRect();
  const fromWidth = Math.min(rect.width, Math.max(0, (window.innerWidth || 360) - 8));
  if (fromWidth <= 58) {
    backProgress = 0;
    applyBackPill();
    return;
  }
  // A pílula "desprende" das duas laterais, vira uma bola e só então some.
  // Fill: none devolve width/left ao CSS ao terminar; simultaneamente
  // zeramos o progresso e escondemos pela variável --back-pill.
  const toWidth = 58;
  const toLeft = Math.max(4, rect.left + (fromWidth - toWidth) / 2);
  backPillHiding = true;
  backProgress = 1;
  applyBackPill();
  el.style.willChange = 'width, left, opacity';
  const my = ++backPillAnimToken;
  const anim = el.animate(
    [
      { width: `${fromWidth}px`, left: `${rect.left}px`, opacity: 1, offset: 0 },
      { width: `${toWidth}px`, left: `${toLeft}px`, opacity: 0.92, offset: 0.72 },
      { width: `${toWidth}px`, left: `${toLeft}px`, opacity: 0, offset: 1 },
    ],
    { duration: 360, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  );
  backPillAnim = anim;
  const label = el.querySelector<HTMLElement>('span');
  if (label) {
    backPillLabelAnims.push(
      label.animate(
        [{ opacity: 1 }, { opacity: 0 }],
        { duration: 140, easing: 'ease-out', fill: 'forwards' },
      ),
    );
  }
  anim.finished.then(() => {
    if (my !== backPillAnimToken) return;
    backPillAnim = null;
    backPillHiding = false;
    backProgress = 0;
    backPillLabelAnims.forEach((a) => a.cancel());
    backPillLabelAnims = [];
    applyBackPill();
    el.style.willChange = '';
  }).catch(() => { /* cancelada por um novo gesto */ });
}

export function setBarsHide(value: number): void {
  barsHideValue = Math.max(0, Math.min(1, value));
  applyBarsHide();
}

export function getBarsHide(): number {
  return barsHideValue;
}

export function stopBarsHideAnimation(): void {
  cancelAnimationFrame(hideRaf);
  hideToken++;
}

export function animateBarsHide(from: number, to: number, duration: number, onDone?: () => void): void {
  cancelAnimationFrame(hideRaf);
  const my = ++hideToken;
  if (prefersReducedMotion()) {
    setBarsHide(to);
    onDone?.();
    return;
  }
  const dur = Math.max(1, duration);
  const start = performance.now();
  const step = (now: number) => {
    if (my !== hideToken) return;
    const t = Math.min(1, (now - start) / dur);
    setBarsHide(from + (to - from) * EASE_SOFT(t));
    if (t < 1) hideRaf = requestAnimationFrame(step);
    else onDone?.();
  };
  hideRaf = requestAnimationFrame(step);
}
