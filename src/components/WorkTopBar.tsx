import { useCallback, useLayoutEffect, useRef } from 'react';
import { useScreenScrollEffect, useScreenScrollRef } from '../navigation/screen-scroll';

function clamp01(n: number): number {
  if (n < 0) return 0;
  if (n > 1) return 1;
  return n;
}

/** Primeiro ancestral com rolagem vertical própria. */
function findScroller(from: HTMLElement | null): HTMLElement | null {
  let el: HTMLElement | null = from;
  while (el && el !== document.body) {
    const overflowY = getComputedStyle(el).overflowY;
    if (overflowY === 'auto' || overflowY === 'scroll') return el;
    el = el.parentElement;
  }
  return null;
}

/**
 * TopBar compartilhada pela obra online e offline. Em repouso ela se mistura
 * ao herói; ao rolar fica opaca e mostra o título centralizado.
 *
 * O header fica dentro do bloco que a tela marca com
 * `min-height: calc(100% + var(--work-topbar-collapse))`. Este componente mede
 * a distância exata até cobrir título + autor e grava a variável no próprio
 * bloco (pai do header) — assim a tela sempre tem rolagem suficiente para
 * esconder o herói e nenhuma rolagem vazia além disso.
 */
export function WorkTopBar({
  title,
  titleRef,
}: {
  title: string;
  titleRef: React.RefObject<HTMLDivElement | null>;
}) {
  const scrollRef = useScreenScrollRef();
  const barRef = useRef<HTMLElement>(null);
  const barTitleRef = useRef<HTMLHeadingElement>(null);
  const collapseAt = useRef(96);

  const applyProgress = useCallback((scrollTop: number) => {
    const bar = barRef.current;
    if (!bar) return;
    const collapse = Math.max(1, collapseAt.current);
    // Impede o header de "passar do ponto": coberto título+autor, nada muda.
    const capped = Math.min(scrollTop, collapse);
    const progress = clamp01(capped / collapse);
    // Escrever atributo/estilo a cada frame invalida o estilo deste header
    // (que carrega backdrop-filter) mesmo quando o valor não mudou — e ele
    // muda só no início da rolagem e no fim do trecho que cobre o título.
    // Gravar apenas a diferença evita recálculo de estilo e recomposição do
    // desfoque em quase todos os frames da rolagem.
    const solid = capped > 4 ? 'true' : 'false';
    if (bar.dataset.solid !== solid) bar.dataset.solid = solid;
    const title = barTitleRef.current;
    if (title) {
      const opacity = `${Math.round(clamp01(progress * 2.2) * 20) / 20}`;
      if (title.style.opacity !== opacity) title.style.opacity = opacity;
    }
  }, []);

  useScreenScrollEffect(applyProgress);

  useLayoutEffect(() => {
    const box = barRef.current?.parentElement ?? null;
    let observer: ResizeObserver | null = null;
    let observed: HTMLElement | null = null;

    const measure = () => {
      const titleEl = titleRef.current;
      const bar = barRef.current;
      if (!titleEl || !bar) return;
      // O ref do scroller do contexto é anexado depois dos layout effects dos
      // filhos; quando ainda está nulo, usa o ancestral rolável do header.
      const scroller = scrollRef?.current ?? findScroller(box ?? bar);
      const scrollTop = scroller?.scrollTop ?? 0;
      const titleBottom = titleEl.getBoundingClientRect().bottom + scrollTop;
      const barBottom = bar.getBoundingClientRect().bottom;
      // Arredonda para cima: o navegador trunca alturas em sub-pixels e uma
      // fração de pixel já deixa a última linha do autor aparecendo.
      const collapse = Math.max(44, Math.ceil(titleBottom - barBottom));
      collapseAt.current = collapse;
      box?.style.setProperty('--work-topbar-collapse', `${collapse}px`);
      applyProgress(scrollTop);

      // Remede quando o bloco do título mudar de altura (1↔2 linhas, fonte).
      observer ??= new ResizeObserver(() => measure());
      if (observed !== titleEl) {
        if (observed) observer.unobserve(observed);
        observer.observe(titleEl);
        observed = titleEl;
      }
    };

    // Os refs dos elementos do herói podem não estar anexados no primeiro
    // layout effect, então mede no próximo frame e de novo após as fontes.
    const frame = requestAnimationFrame(measure);
    const timers = [window.setTimeout(measure, 80), window.setTimeout(measure, 350)];
    void document.fonts?.ready.then(() => measure()).catch(() => undefined);
    window.addEventListener('resize', measure);

    return () => {
      cancelAnimationFrame(frame);
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener('resize', measure);
      observer?.disconnect();
      box?.style.removeProperty('--work-topbar-collapse');
    };
  }, [title, scrollRef, titleRef, applyProgress]);

  return (
    <header
      ref={barRef}
      data-solid="false"
      className="work-topbar sticky top-0 z-30 border-b border-transparent transition-colors duration-200"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="bar-col flex h-12 items-center px-4">
        <h1
          ref={barTitleRef}
          className="min-w-0 flex-1 truncate text-center text-[15px] font-bold"
          style={{ opacity: 0 }}
        >
          {title}
        </h1>
      </div>
    </header>
  );
}
