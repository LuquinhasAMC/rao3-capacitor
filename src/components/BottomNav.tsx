import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ArrowDownToLine, ArrowLeft, ArrowUpToLine, Ellipsis, Library, Search, Settings } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '../lib/utils';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { useTabMotion } from '../navigation/tab-motion';
import { getNavBackDrag, prefersReducedMotion, registerNavMotion } from '../navigation/nav-motion';
import { EASE_EMPHASIZED } from '../navigation/easing';
import { scrollActiveScreen } from '../navigation/screen-scroll';
import { TAB_PATHS, tabIndexFor } from '../routes';
import { useWideNav } from '../hooks/useWideNav';
import { lightHaptic } from '../lib/haptics';
import { screenGesturesEnabled } from '../store/useSettingsStore';
import { useBottomBarActionStore, type BottomBarAction } from '../store/useBottomBarActionStore';

const MAIN_ITEMS = [
  { to: '/library', icon: Library, key: 'library' as const },
  { to: '/search', icon: Search, key: 'search' as const },
  { to: '/settings', icon: Settings, key: 'settings' as const },
];

const CHIP =
  'flex h-full flex-1 flex-col items-center justify-center gap-0.5 rounded-xl bg-muted text-[11px] font-semibold text-muted-foreground transition-colors active:text-foreground hover:bg-muted hover:text-foreground';

// Mesmo chip, adaptado ao trilho: sem `flex-1`/`h-full` (no trilho cada item
// tem altura fixa própria) e com o mesmo raio de base do grupo vertical
// (`.rail-subnav` sobrescreve por posição, como `.settings-subnav` faz na
// barra inferior).
const RAIL_CHIP =
  'flex h-[60px] flex-col items-center justify-center gap-0.5 rounded-xl bg-muted text-[11px] font-semibold text-muted-foreground transition-colors duration-200 active:text-foreground hover:bg-muted hover:text-foreground';

// Ação flutuante: mesmo chip do trilho, com o fundo azul.
const RAIL_ACTION =
  'flex h-[60px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl bg-blue-600 text-[11px] font-semibold text-white transition-colors duration-200 hover:bg-blue-700 active:bg-blue-700';

type ItemRect = { left: number; top: number; width: number; height: number };

const ACTIONS_ENTER_MS = 280;
const ACTIONS_EXIT_MS = 250;
type ActionPhase = 'enter' | 'exit';

/** No máximo 2 botões na barra: com mais ações, a primeira fica direta e a
 *  segunda vira "..." com as demais opções num popover. */
const MAX_VISIBLE_ACTIONS = 2;

function splitActions(actions: BottomBarAction[]): { visible: BottomBarAction[]; more: BottomBarAction[] } {
  if (actions.length <= MAX_VISIBLE_ACTIONS) return { visible: actions, more: [] };
  return { visible: actions.slice(0, 1), more: actions.slice(1) };
}

/** Botão "..." que abre/fecha o popover com o resto das ações. */
function ActionOverflowMenu({
  actions,
  side,
  disabled,
  triggerLabel,
  triggerClassName,
}: {
  actions: BottomBarAction[];
  side: 'top' | 'right';
  disabled?: boolean;
  triggerLabel: string;
  triggerClassName: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open && !disabled} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" aria-label={triggerLabel} title={triggerLabel} className={triggerClassName}>
          <Ellipsis size={18} />
        </button>
      </PopoverTrigger>
      <PopoverContent side={side} align="end" sideOffset={8} className="w-64 p-3">
        {/* Mesmo desenho dos botões de ação da tela de obra: pílula
            arredondada com o ícone dentro e o texto pequeno embaixo. */}
        <div className="grid grid-cols-2 gap-3">
          {actions.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => {
                setOpen(false);
                a.onPress();
              }}
              aria-label={a.label}
              title={a.label}
              className="flex w-full flex-col items-center gap-1.5"
            >
              <span
                className={cn(
                  'flex h-11 w-full items-center justify-center rounded-full transition-colors',
                  a.destructive
                    ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive/90'
                    : 'bg-muted text-foreground hover:bg-accent active:bg-accent',
                )}
              >
                {a.icon}
              </span>
              <span className="line-clamp-2 text-center text-[11px] font-bold leading-tight">{a.label}</span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Ações da rota atual. Quando a rota troca sem arraste (Limpar/Aplicar/Voltar),
 * a última lista fica montada até a animação de saída terminar (finishExit).
 * No gesto de voltar a barra já recolheu com o dedo, então ela some direto
 * (sem reabrir).
 */
function useBarActions(): { actions: BottomBarAction[]; phase: ActionPhase; finishExit: () => void } {
  const { pathname } = useLocation();
  const stored = useBottomBarActionStore((s) => s.actions);
  const current = stored.filter((a) => a.path === pathname);
  // Última lista vista: é mantida durante a animação de saída depois que a
  // rota muda (fechamento rápido por botão).
  const [lastItems, setLastItems] = useState<BottomBarAction[]>([]);
  const currentLength = current.length;

  const dragClosed = currentLength === 0 && lastItems.length > 0 && getNavBackDrag() > 0.01;
  const exiting = currentLength === 0 && lastItems.length > 0 && !dragClosed;
  const actions = currentLength > 0 ? current : exiting ? lastItems : [];

  /* eslint-disable react-hooks/set-state-in-effect -- espelha a lista para a animação de saída */
  useEffect(() => {
    if (currentLength > 0) {
      setLastItems(current);
      return;
    }
    // Fechou arrastando: a barra já está recolhida com o dedo; some na hora.
    if (lastItems.length > 0 && getNavBackDrag() > 0.01) setLastItems([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLength]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const finishExit = useCallback(() => setLastItems((items) => (items.length > 0 ? [] : items)), []);
  return { actions, phase: exiting ? 'exit' : 'enter', finishExit };
}

/**
 * Anima --bar-actions-p (0..1) no wrapper das ações: 0 → 1 na entrada e
 * 1 → 0 na saída. O recolhimento do dedo continua vindo de --nav-back-drag;
 * o estilo final é o produto dos dois.
 */
function useActionReveal(
  elRef: React.RefObject<HTMLDivElement | null>,
  phase: ActionPhase,
  active: boolean,
  onExitDone: () => void,
): void {
  const pRef = useRef(0);
  useLayoutEffect(() => {
    const el = elRef.current;
    if (!el) {
      pRef.current = 0;
      if (phase === 'exit') onExitDone();
      return;
    }
    const target = phase === 'enter' ? 1 : 0;
    const from = pRef.current;
    if (prefersReducedMotion() || from === target) {
      pRef.current = target;
      el.style.setProperty('--bar-actions-p', String(target));
      if (phase === 'exit') onExitDone();
      return;
    }
    // Parte do valor atual (0 na montagem) antes do primeiro quadro, para o
    // grupo não piscar cheio antes de começar a animar.
    el.style.setProperty('--bar-actions-p', from.toFixed(4));
    const total = phase === 'enter' ? ACTIONS_ENTER_MS : ACTIONS_EXIT_MS;
    const duration = total * (0.35 + 0.65 * Math.abs(target - from));
    // O progresso soma o tempo de cada quadro, com salto limitado: se a tela
    // travar (render pesado no meio da troca), a animação não pula para o
    // fim — continua visível e suave nos quadros seguintes.
    let last = 0;
    let elapsed = 0;
    let raf = 0;
    const step = (now: number) => {
      if (last > 0) elapsed += Math.min(now - last, 24);
      last = now;
      const t = Math.min(1, elapsed / duration);
      const value = from + (target - from) * EASE_EMPHASIZED(t);
      pRef.current = value;
      el.style.setProperty('--bar-actions-p', value.toFixed(4));
      if (t < 1) raf = requestAnimationFrame(step);
      else if (phase === 'exit') onExitDone();
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // `active` entra nas dependências para o efeito rodar quando o wrapper
    // monta/desmonta, mesmo que a fase continue 'enter'.
  }, [elRef, phase, active, onExitDone]);
}

/** Botão do trilho lateral (voltar / topo / fim). */
function RailButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Button
      variant="ghost"
      type="button"
      onClick={onClick}
      aria-label={label}
      className={RAIL_CHIP}
    >
      {children}
      <span>{label}</span>
    </Button>
  );
}

function ControlsBar({ interactive }: { interactive: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { actions, phase, finishExit } = useBarActions();
  const exiting = phase === 'exit';
  const actionsRef = useRef<HTMLDivElement>(null);
  useActionReveal(actionsRef, phase, actions.length > 0, finishExit);
  const { visible, more } = splitActions(actions);
  const slots = visible.length + (more.length > 0 ? 1 : 0);
  // Largura real do grupo de ações (divisor de 1px + chips de 48px + vãos de
  // 6px) para o recolhimento acompanhar o dedo e a entrada/saída animarem.
  const actionsWidth = 1 + slots * 48 + slots * 6;
  return (
    <div
      className={cn(
        'bottom-bar-controls absolute inset-x-0 bottom-0 z-0',
        interactive ? 'pointer-events-auto' : 'pointer-events-none',
      )}
      aria-hidden={!interactive}
    >
      <nav className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {/* Os botões de ação ficam dentro da própria bottomBar, mas num grupo
            próprio, separado dos controles por um divisor (não compartilham
            o contorno segmentado). Entram/saem animados (--bar-actions-p) e,
            durante o gesto de voltar, recolhem junto com o dedo
            (--nav-back-drag). */}
        <div className="mx-auto flex max-w-md">
          <div
            className={cn(
              'settings-subnav flex h-[62px] w-full items-stretch gap-1.5 rounded-full border bg-card p-1.5 shadow-lg',
              !interactive && 'pointer-events-none',
            )}
          >
            <Button variant="ghost" onClick={() => navigate(-1)} className={CHIP} aria-label={t('nav.back')}>
              <ArrowLeft size={22} strokeWidth={2} />
              <span>{t('nav.back')}</span>
            </Button>
            <Button variant="ghost" onClick={() => scrollActiveScreen('top')} className={CHIP} aria-label={t('nav.top')}>
              <ArrowUpToLine size={22} strokeWidth={2} />
              <span>{t('nav.top')}</span>
            </Button>
            <Button variant="ghost" onClick={() => scrollActiveScreen('bottom')} className={CHIP} aria-label={t('nav.bottom')}>
              <ArrowDownToLine size={22} strokeWidth={2} />
              <span>{t('nav.bottom')}</span>
            </Button>
            {actions.length > 0 && (
              <div
                ref={actionsRef}
                className={cn(
                  'bottom-bar-action flex min-w-0 items-stretch gap-1.5 overflow-hidden',
                  exiting && 'pointer-events-none',
                )}
                style={{
                  maxWidth: `calc(var(--bar-actions-p, 1) * (1 - var(--nav-back-drag, 0)) * ${actionsWidth}px)`,
                  opacity: 'calc(var(--bar-actions-p, 1) * (1 - var(--nav-back-drag, 0)))',
                }}
                aria-hidden={exiting || undefined}
                inert={exiting || undefined}
              >
                <span aria-hidden className="my-1.5 w-px shrink-0 self-stretch rounded-full bg-border" />
                {visible.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={a.onPress}
                    aria-label={a.label}
                    title={a.label}
                    className={cn(
                      'flex h-full w-12 shrink-0 items-center justify-center text-[11px] font-semibold transition-colors',
                      a.destructive
                        ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive/90'
                        : 'bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-700',
                    )}
                  >
                    {a.icon}
                  </button>
                ))}
                {more.length > 0 && (
                  <ActionOverflowMenu
                    actions={more}
                    side="top"
                    disabled={exiting}
                    triggerLabel={t('search.more_actions')}
                    triggerClassName="flex h-full w-12 shrink-0 items-center justify-center bg-blue-600 text-[11px] font-semibold text-white transition-colors hover:bg-blue-700 active:bg-blue-700"
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </nav>
    </div>
  );
}

export function BottomNav() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const pillRef = useRef<HTMLSpanElement>(null);
  const itemsRef = useRef<ItemRect[]>([]);
  // Posição visível da pílula no eixo da barra: X na horizontal, Y no trilho.
  const pillPosRef = useRef(0);
  const pillWidthRef = useRef(0);
  const pillDragPosRef = useRef<number | null>(null);
  // Centros dos itens em coordenadas de tela, medidos uma vez no começo do
  // arraste: durante o gesto as posições não mudam, então não há por que ler
  // o layout a cada evento de ponteiro.
  const dragRects = useRef<ItemRect[]>([]);
  const dragFrame = useRef(0);
  const pendingPointer = useRef<number | null>(null);
  const pillDrag = useRef<{
    pointerId: number;
    /** Onde o dedo tocou (coordenada de tela). */
    startPointer: number;
    /** Onde a pílula estava no eixo, relativo ao cartão. */
    startPos: number;
    active: number;
    target: number | null;
    moved: boolean;
    captured: boolean;
  } | null>(null);
  const suppressClick = useRef(false);
  const suppressTimer = useRef(0);
  const wide = useWideNav();
  const { actions, phase, finishExit } = useBarActions();
  const railExiting = phase === 'exit';
  const railActionsRef = useRef<HTMLDivElement>(null);
  useActionReveal(railActionsRef, phase, wide && actions.length > 0, finishExit);
  const { visible: railVisible, more: railMore } = splitActions(actions);
  const railSlots = railVisible.length + (railMore.length > 0 ? 1 : 0);
  // Altura real do grupo de ações do trilho (divisor de 1px + chips de 60px
  // + vãos de 4px) para o recolhimento acompanhar o dedo e a entrada/saída.
  const railActionsHeight = 1 + railSlots * 64;
  const wideRef = useRef(wide);
  useLayoutEffect(() => {
    wideRef.current = wide;
  }, [wide]);

  const active = Math.max(0, tabIndexFor(location.pathname));
  // Só re-renderiza quando o índice arredondado muda; o movimento da pílula
  // é aplicado direto no DOM pelo syncPill.
  const displayedIndex = useTabMotion((s) => {
    const offset = s.from + (s.to - s.from) * s.progress;
    return Math.min(MAIN_ITEMS.length - 1, Math.max(0, Math.round(offset)));
  });
  // A rota inicial do WebView é "/" e mostra a Biblioteca. Ela também é uma
  // raiz de aba, igual ao NavigationHost; sem isso a barra fica sem toque.
  const isTab = tabIndexFor(location.pathname) >= 0 || location.pathname === '/';
  const isReader =
    location.pathname.startsWith('/chapter/') && !location.pathname.endsWith('/translate');

  const syncPill = useCallback(() => {
    const pill = pillRef.current;
    const items = itemsRef.current;
    if (!pill || items.length < MAIN_ITEMS.length) return;
    const s = useTabMotion.getState();
    const offset = Math.min(items.length - 1, Math.max(0, s.from + (s.to - s.from) * s.progress));
    const lo = Math.floor(offset);
    const hi = Math.min(items.length - 1, Math.ceil(offset));
    const f = offset - lo;
    if (wideRef.current) {
      // Trilho: a pílula anda na vertical e tem a altura do item.
      const top = items[lo]!.top + (items[hi]!.top - items[lo]!.top) * f;
      const height = items[lo]!.height + (items[hi]!.height - items[lo]!.height) * f;
      const visibleTop = pillDragPosRef.current ?? top;
      pillPosRef.current = visibleTop;
      pill.style.height = `${height}px`;
      pill.style.transform = `translate3d(0, ${visibleTop}px, 0)`;
      return;
    }
    const left = items[lo]!.left + (items[hi]!.left - items[lo]!.left) * f;
    const width = items[lo]!.width + (items[hi]!.width - items[lo]!.width) * f;
    const visibleLeft = pillDragPosRef.current ?? left;
    pillPosRef.current = visibleLeft;
    if (pillWidthRef.current !== width) {
      pillWidthRef.current = width;
      pill.style.width = `${width}px`;
    }
    // Transform em vez de left/width: a pílula continua no compositor e não
    // força layout a cada frame do arraste/transição.
    pill.style.transform = `translate3d(${visibleLeft}px, -50%, 0)`;
  }, []);

  useLayoutEffect(() => {
    const measure = () => {
      itemsRef.current = itemRefs.current.map((el) =>
        el
          ? { left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight }
          : { left: 0, top: 0, width: 0, height: 0 },
      );
      syncPill();
    };
    measure();
    window.addEventListener('resize', measure);
    const id = window.setTimeout(measure, 60);
    return () => {
      window.removeEventListener('resize', measure);
      window.clearTimeout(id);
    };
    // O cartão do trilho só existe nas abas: ao voltar para uma aba ele monta
    // de novo e precisa medir os itens antes de posicionar a pílula.
  }, [syncPill, wide, isTab, isReader]);

  useLayoutEffect(() => {
    syncPill();
    return useTabMotion.subscribe(syncPill);
  }, [syncPill]);

  const startPillDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isTab || isReader || !screenGesturesEnabled() || itemsRef.current.length < MAIN_ITEMS.length) return;
    if (useTabMotion.getState().phase !== 'idle') return;
    const pos = pillPosRef.current;
    pillDrag.current = {
      pointerId: e.pointerId,
      startPointer: wideRef.current ? e.clientY : e.clientX,
      startPos: pos,
      active,
      target: null,
      moved: false,
      captured: false,
    };
    dragRects.current = itemRefs.current.map((el) => {
      if (!el) return { left: 0, top: 0, width: 0, height: 0 };
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    });
    pendingPointer.current = null;
    pillDragPosRef.current = pos;
    syncPill();
    // Não captura no toque: assim o clique normal da aba continua funcionando.
    // A captura só começa quando o gesto vira arraste de verdade.
  };

  /**
   * Aplica o arraste da pílula uma vez por frame. O dedo emite eventos acima
   * da taxa de quadros; aplicar em cada evento reescreve o estilo da pílula
   * (e das três telas de aba, pela store) várias vezes no mesmo frame.
   */
  const applyPillDragFrame = () => {
    dragFrame.current = 0;
    const d = pillDrag.current;
    const pos = pendingPointer.current;
    pendingPointer.current = null;
    if (!d || pos === null) return;
    const items = itemsRef.current;
    const rects = dragRects.current;
    if (items.length < MAIN_ITEMS.length) return;
    const vertical = wideRef.current;
    const delta = pos - d.startPointer;
    const dir = delta > 0 ? 1 : -1;
    // O alvo é o item mais próximo do dedo, mas o primeiro movimento sempre
    // destrava pelo menos a aba vizinha. Isso permite ir de Biblioteca a
    // Ajustes sem começar o gesto em Explorar.
    let nearest = d.active;
    let best = Number.POSITIVE_INFINITY;
    rects.forEach((rect, i) => {
      if (i >= items.length) return;
      // Centro do item na tela: o dedo está em coordenadas de viewport,
      // enquanto offsetTop/offsetLeft são relativos ao cartão.
      const center = vertical ? rect.top + rect.height / 2 : rect.left + rect.width / 2;
      const distance = Math.abs(center - pos);
      if (distance < best) {
        best = distance;
        nearest = i;
      }
    });
    let target = nearest;
    if (dir > 0) target = Math.max(d.active + 1, target);
    else target = Math.min(d.active - 1, target);
    target = Math.min(MAIN_ITEMS.length - 1, Math.max(0, target));
    if (target !== d.active) {
      if (d.target === null) {
        d.target = target;
        useTabMotion.getState().beginDrag(target);
      } else if (d.target !== target) {
        // Mantém a faixa no mesmo deslocamento ao trocar de alvo: o dedo
        // pode atravessar Explorar sem a tela saltar para outro índice.
        d.target = target;
        useTabMotion.getState().retarget(target);
      }
    } else {
      d.target = target;
      if (useTabMotion.getState().phase === 'drag') useTabMotion.getState().retarget(target);
    }
    // A pílula acompanha o dedo por todo o caminho até a aba escolhida. O
    // progresso vem da posição da pílula (não do dedo relativo ao início),
    // então trocar de alvo no meio do gesto não move o conteúdo.
    const fromItem = items[d.active]!;
    const toItem = items[target]!;
    const fromPos = vertical ? fromItem.top : fromItem.left;
    const toPos = vertical ? toItem.top : toItem.left;
    const minPos = Math.min(fromPos, toPos);
    const maxPos = Math.max(fromPos, toPos);
    const pillPos = Math.min(maxPos, Math.max(minPos, d.startPos + delta));
    const span = toPos - fromPos;
    useTabMotion.getState().drag(span === 0 ? 0 : (pillPos - fromPos) / span);
    pillDragPosRef.current = pillPos;
    syncPill();
  };

  /** Aplica agora o último movimento pendente (usado ao soltar o dedo). */
  const flushPillDragFrame = () => {
    if (dragFrame.current) {
      cancelAnimationFrame(dragFrame.current);
      dragFrame.current = 0;
    }
    applyPillDragFrame();
  };

  const movePillDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = pillDrag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    if (itemsRef.current.length < MAIN_ITEMS.length) return;
    const pos = wideRef.current ? e.clientY : e.clientX;
    const delta = pos - d.startPointer;
    if (!d.moved && Math.abs(delta) < 8) return;
    d.moved = true;
    if (!d.captured) {
      d.captured = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch { /* WebView antigo */ }
    }
    pendingPointer.current = pos;
    if (!dragFrame.current) dragFrame.current = requestAnimationFrame(applyPillDragFrame);
    e.preventDefault();
  };

  const finishPillDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = pillDrag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    flushPillDragFrame();
    pillDrag.current = null;
    const vertical = wideRef.current;
    const finalPos = pillDragPosRef.current ?? pillPosRef.current;
    const finalWidth = pillWidthRef.current;
    const items = itemsRef.current;
    pillDragPosRef.current = null;
    if (!d.moved) {
      syncPill();
      return;
    }
    suppressClick.current = true;
    window.clearTimeout(suppressTimer.current);
    suppressTimer.current = window.setTimeout(() => { suppressClick.current = false; }, 350);
    // O item mais próximo do centro da pílula vence.
    const center = finalPos + (vertical ? items[d.active]!.height : finalWidth) / 2;
    let nearest = 0;
    let best = Number.POSITIVE_INFINITY;
    items.forEach((item, i) => {
      const itemCenter = vertical ? item.top + item.height / 2 : item.left + item.width / 2;
      const dist = Math.abs(itemCenter - center);
      if (dist < best) {
        best = dist;
        nearest = i;
      }
    });
    const commit = nearest !== d.active;
    if (commit) void lightHaptic();
    // setIndex devolve ao centro da aba quando o gesto é cancelado e anima
    // até o destino quando ele é confirmado — inclusive saltos de duas abas.
    useTabMotion.getState().setIndex(nearest);
    if (commit) navigate(TAB_PATHS[nearest] ?? TAB_PATHS[d.active]!, { replace: false });
    syncPill();
  };

  const cancelPillDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = pillDrag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    if (dragFrame.current) {
      cancelAnimationFrame(dragFrame.current);
      dragFrame.current = 0;
    }
    pendingPointer.current = null;
    pillDrag.current = null;
    pillDragPosRef.current = null;
    if (d.moved) {
      suppressClick.current = true;
      window.clearTimeout(suppressTimer.current);
      suppressTimer.current = window.setTimeout(() => { suppressClick.current = false; }, 350);
      // Sempre volta para a aba de origem, mesmo que o alvo intermediário
      // tenha mudado durante o arraste.
      useTabMotion.getState().setIndex(d.active);
    }
    syncPill();
  };

  if (wide) {
    return (
      <div
        ref={registerNavMotion}
        className={cn(
          'fixed top-0 z-40 h-dvh w-[var(--nav-rail)] will-change-transform',
          isReader ? 'pointer-events-none' : 'pointer-events-auto',
        )}
        data-bar-reading={isReader ? 'true' : 'false'}
        style={{
          // Trilho flutuante: acompanha o limite da coluna de conteúdo em vez
          // de colar na borda da tela em monitores largos.
          left: 'var(--nav-rail-left)',
          // Mesma saída da barra inferior (--bars-hide), adaptada ao trilho:
          // em vez de descer 140% da própria altura — que, num trilho de tela
          // inteira, o tiraria de cena no primeiro ponto da animação —, ele
          // desliza pela borda esquerda percorrendo exatamente a distância
          // até ficar fora da tela (posição à esquerda + largura do trilho).
          transform:
            'translateX(calc(var(--bars-hide, 0) * (var(--nav-rail-left) + var(--nav-rail)) * -1))',
          paddingTop: 'env(safe-area-inset-top)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        {/* Mesma estrutura da barra inferior: os dois cartões sempre montados,
            empilhados na mesma célula e trocados pela animação (só mudam os
            pointer-events e o aria). */}
        <div className="grid h-full w-full grid-cols-1 grid-rows-1 place-items-center">
          <div
            className={cn(
              'rail-bar-main relative z-10 col-start-1 row-start-1 w-[72px]',
              isTab && !isReader ? 'pointer-events-auto' : 'pointer-events-none',
            )}
            aria-hidden={!isTab || isReader}
          >
            <div
              className={cn(
                'relative flex touch-none flex-col items-stretch gap-1 rounded-[26px] border bg-card p-1.5 shadow-lg',
                (!isTab || isReader) && 'pointer-events-none',
              )}
              onPointerDown={startPillDrag}
              onPointerMove={movePillDrag}
              onPointerUp={finishPillDrag}
              onPointerCancel={cancelPillDrag}
              onClickCapture={(e) => {
                if (suppressClick.current) {
                  suppressClick.current = false;
                  e.preventDefault();
                  e.stopPropagation();
                }
              }}
            >
              <span
                ref={pillRef}
                aria-hidden
                className="absolute left-1.5 right-1.5 top-0 h-[60px] rounded-[20px] bg-foreground will-change-transform"
                style={{ transform: 'translate3d(0, 0, 0)' }}
              />
              {MAIN_ITEMS.map(({ to, icon: Icon, key }, i) => (
                <button
                  key={to}
                  type="button"
                  ref={(el) => {
                    itemRefs.current[i] = el;
                  }}
                  aria-current={displayedIndex === i ? 'page' : undefined}
                  className={cn(
                    'relative z-10 flex h-[60px] flex-col items-center justify-center gap-1 rounded-[20px] text-[10px] font-semibold transition-colors duration-200',
                    displayedIndex === i ? 'text-background' : 'text-muted-foreground',
                  )}
                  onClick={() => navigate(to)}
                >
                  <Icon size={22} strokeWidth={2} />
                  <span>{t(`nav.${key}`)}</span>
                </button>
              ))}
            </div>
          </div>
          <div
            className={cn(
              'rail-bar-controls relative z-0 col-start-1 row-start-1 w-[72px]',
              !isTab && !isReader ? 'pointer-events-auto' : 'pointer-events-none',
            )}
            aria-hidden={isTab || isReader}
          >
            <div className="flex flex-col items-stretch">
              <nav
                className={cn(
                  'rail-subnav flex flex-col items-stretch gap-1 rounded-[26px] border bg-card p-1.5 shadow-lg',
                  (isTab || isReader) && 'pointer-events-none',
                )}
              >
                <RailButton label={t('nav.back')} onClick={() => navigate(-1)}>
                  <ArrowLeft size={22} strokeWidth={2} />
                </RailButton>
                <RailButton label={t('nav.top')} onClick={() => scrollActiveScreen('top')}>
                  <ArrowUpToLine size={22} strokeWidth={2} />
                </RailButton>
                <RailButton label={t('nav.bottom')} onClick={() => scrollActiveScreen('bottom')}>
                  <ArrowDownToLine size={22} strokeWidth={2} />
                </RailButton>
                {/* No trilho as ações também ficam dentro do cartão, num grupo
                    próprio separado dos controles por um divisor. Entram/saem
                    animadas e recolhem junto com o dedo no gesto de voltar. */}
                {actions.length > 0 && (
                  <div
                    ref={railActionsRef}
                    className={cn(
                      'bottom-bar-action flex flex-col items-stretch gap-1 overflow-hidden',
                      railExiting && 'pointer-events-none',
                    )}
                    style={{
                      maxHeight: `calc(var(--bar-actions-p, 1) * (1 - var(--nav-back-drag, 0)) * ${railActionsHeight}px)`,
                      opacity: 'calc(var(--bar-actions-p, 1) * (1 - var(--nav-back-drag, 0)))',
                    }}
                    aria-hidden={railExiting || undefined}
                    inert={railExiting || undefined}
                  >
                    <span aria-hidden className="mx-1.5 h-px shrink-0 bg-border" />
                    {railVisible.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={a.onPress}
                        aria-label={a.shortLabel ?? a.label}
                        title={a.label}
                        className={cn(
                          RAIL_ACTION,
                          a.destructive && 'bg-destructive hover:bg-destructive/90 active:bg-destructive/90',
                        )}
                      >
                        {a.icon}
                      </button>
                    ))}
                    {railMore.length > 0 && (
                      <ActionOverflowMenu
                        actions={railMore}
                        side="right"
                        disabled={railExiting}
                        triggerLabel={t('search.more_actions')}
                        triggerClassName={RAIL_ACTION}
                      />
                    )}
                  </div>
                )}
              </nav>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={registerNavMotion}
      className={cn(
        'fixed inset-x-0 bottom-0 z-40 will-change-transform',
        // A raiz fica realmente clicável nas telas normais. Antes dependíamos
        // de pointer-events-auto apenas nos filhos, o que não funciona de
        // forma confiável no WebView do Android.
        isReader ? 'pointer-events-none' : 'pointer-events-auto',
      )}
      data-bar-reading={isReader ? 'true' : 'false'}
      style={{ transform: 'translateY(calc(var(--bars-hide, 0) * 140%))' }}
    >
      <div
        className={cn(
          'bottom-bar-main relative z-10',
          isTab && !isReader ? 'pointer-events-auto' : 'pointer-events-none',
        )}
        aria-hidden={!isTab || isReader}
      >
        <nav className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div
            className={cn(
              'relative mx-auto flex h-[62px] max-w-md touch-none items-stretch justify-around rounded-full border bg-card px-2 shadow-lg',
              (!isTab || isReader) && 'pointer-events-none',
            )}
            onPointerDown={startPillDrag}
            onPointerMove={movePillDrag}
            onPointerUp={finishPillDrag}
            onPointerCancel={cancelPillDrag}
            onClickCapture={(e) => {
              if (suppressClick.current) {
                suppressClick.current = false;
                e.preventDefault();
                e.stopPropagation();
              }
            }}
          >
            <span
              ref={pillRef}
              aria-hidden
              className="absolute left-0 top-1/2 h-[48px] rounded-full bg-foreground will-change-transform"
              style={{ transform: 'translate3d(0, -50%, 0)' }}
            />
            {MAIN_ITEMS.map(({ to, icon: Icon, key }, i) => (
              <button
                key={to}
                type="button"
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                aria-current={displayedIndex === i ? 'page' : undefined}
                className={cn(
                  'relative z-10 flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold transition-colors duration-200',
                  displayedIndex === i ? 'text-background' : 'text-muted-foreground',
                )}
                onClick={() => {
                  if (suppressClick.current) return;
                  navigate(to);
                }}
              >
                <Icon size={22} strokeWidth={2} />
                <span>{t(`nav.${key}`)}</span>
              </button>
            ))}
          </div>
        </nav>
      </div>

      <ControlsBar interactive={!isTab && !isReader} />
    </div>
  );
}
