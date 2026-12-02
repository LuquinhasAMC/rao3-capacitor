import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '../lib/utils';
import { useScreenScrollEffect, useScreenScrollRef } from '../navigation/screen-scroll';

const FALLBACK_LARGE_H = 56;

function clamp01(n: number): number {
  if (n < 0) return 0;
  if (n > 1) return 1;
  return n;
}

/**
 * Top bar das telas internas (mesmo padrão dos Ajustes):
 * - título grande de até 2 linhas, que some gradativamente ao rolar;
 * - mini-bar com o título em uma linha (e ações à esquerda, quando houver);
 * - as ações ficam acima do título grande em repouso e migram para a
 *   esquerda da mini-bar durante a rolagem.
 * O scroll é o da própria tela (ScreenScroller), não o do documento.
 *
 * A rolagem atualiza estilos imperativamente (sem estado React por pixel),
 * então o conteúdo grande da página não é reconciliado durante o gesto.
 */
export function CollapsingPage({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const scrollRef = useScreenScrollRef();
  const [largeH, setLargeH] = useState(FALLBACK_LARGE_H);
  const largeHRef = useRef(FALLBACK_LARGE_H);
  const headerRef = useRef<HTMLElement>(null);
  const miniActionsRef = useRef<HTMLDivElement>(null);
  const miniTitleRef = useRef<HTMLHeadingElement>(null);
  const largeRef = useRef<HTMLDivElement>(null);
  const largeActionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef?.current?.scrollTo({ top: 0 });
    // Só na montagem da tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useScreenScrollEffect((scrollTop) => {
    const collapse = Math.max(40, largeHRef.current);
    const progress = clamp01(scrollTop / collapse);
    const solid = progress > 0.04;
    const showMiniActions = progress > 0.45;

    if (headerRef.current) {
      headerRef.current.style.backgroundColor = solid ? 'var(--background)' : 'transparent';
      headerRef.current.style.borderBottomColor = solid ? 'var(--border)' : 'transparent';
    }
    if (miniActionsRef.current) {
      miniActionsRef.current.style.opacity = `${progress}`;
      miniActionsRef.current.style.pointerEvents = showMiniActions ? 'auto' : 'none';
    }
    if (miniTitleRef.current) {
      miniTitleRef.current.style.opacity = `${progress}`;
    }
    if (largeRef.current) {
      largeRef.current.style.opacity = `${1 - progress}`;
      largeRef.current.style.transform = `translate3d(0, ${(-10 * progress).toFixed(2)}px, 0)`;
    }
    if (largeActionsRef.current) {
      largeActionsRef.current.style.pointerEvents = progress > 0.05 ? 'none' : 'auto';
    }
  });

  useLayoutEffect(() => {
    const measure = () => {
      const h = largeRef.current?.offsetHeight ?? 0;
      if (h > 0) {
        largeHRef.current = h;
        setLargeH(h);
      }
    };
    measure();
    window.addEventListener('resize', measure);
    const id = window.setTimeout(measure, 100);
    return () => {
      window.removeEventListener('resize', measure);
      window.clearTimeout(id);
    };
  }, [title, actions]);

  return (
    <div style={{ minHeight: `calc(100% + ${Math.max(40, largeH)}px)` }}>
      <header
        ref={headerRef}
        className="sticky top-0 z-30 border-b border-transparent transition-colors duration-200"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div className="bar-col relative flex h-12 items-center justify-center px-3">
          {actions && (
            <div
              ref={miniActionsRef}
              className="absolute inset-y-0 left-3 z-10 flex items-center gap-1"
              style={{ opacity: 0, pointerEvents: 'none' }}
            >
              {actions}
            </div>
          )}
          <h1
            ref={miniTitleRef}
            className={cn(
              'min-w-0 truncate text-center text-[15px] font-bold',
              actions ? 'max-w-[calc(100%-9rem)]' : 'max-w-full',
            )}
            style={{ opacity: 0, pointerEvents: 'none' }}
          >
            {title}
          </h1>
        </div>
      </header>

      <div className="content-col px-4 pb-[calc(var(--nav-bottom-space)+1rem)]">
        <div
          ref={largeRef}
          className="mb-4"
          style={{ opacity: 1, transform: 'translate3d(0, 0, 0)' }}
        >
          {actions && (
            <div
              ref={largeActionsRef}
              className="flex items-center justify-end gap-1 pt-1"
              style={{ pointerEvents: 'auto' }}
            >
              {actions}
            </div>
          )}
          <h2 className="line-clamp-2 pb-1 pt-2 text-left text-[32px] font-bold leading-[1.15] tracking-tight">
            {title}
          </h2>
        </div>
        {children}
      </div>
    </div>
  );
}
