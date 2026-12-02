import { createContext, useContext, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { cn } from '../lib/utils';

const ScreenScrollContext = createContext<{
  ref: RefObject<HTMLDivElement | null>;
  active: boolean;
} | null>(null);

/**
 * Cada tela do app tem seu próprio scroll (não o documento). Isso permite
 * manter as abas montadas lado a lado e animar a entrada/saída de telas
 * sobrepostas sem perder a posição de rolagem de nenhuma delas.
 */
export function ScreenScroller({
  children,
  active,
  className,
}: {
  children: React.ReactNode;
  active?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <ScreenScrollContext.Provider value={{ ref, active: active === true }}>
      <div
        ref={ref}
        data-screen-scroller
        data-screen-active={active ? 'true' : undefined}
        className={cn('h-full w-full touch-pan-y-pinch overflow-y-auto overscroll-none', className)}
      >
        {children}
      </div>
    </ScreenScrollContext.Provider>
  );
}

export function useScreenScrollRef(): RefObject<HTMLDivElement | null> | null {
  return useContext(ScreenScrollContext)?.ref ?? null;
}

/** Verdadeiro quando esta tela é a aba/camada visível no momento. */
export function useScreenActive(): boolean {
  return useContext(ScreenScrollContext)?.active ?? true;
}

/**
 * Escuta a rolagem da tela atual sem re-renderizar o React. O callback roda
 * no máximo uma vez por frame e recebe o scrollTop já atualizado; ideal para
 * headers que acompanham a rolagem com estilos imperativos.
 */
export function useScreenScrollEffect(onScroll: (scrollTop: number) => void): void {
  const ref = useScreenScrollRef();
  const callbackRef = useRef(onScroll);
  useLayoutEffect(() => {
    callbackRef.current = onScroll;
  });

  useLayoutEffect(() => {
    let frame = 0;
    let disposed = false;
    let cleanup = () => {};

    const setup = (el: HTMLElement | null) => {
      if (disposed) return;
      let last = -1;

      const read = () => {
        frame = 0;
        const top = el ? el.scrollTop : window.scrollY;
        if (top === last) return;
        last = top;
        callbackRef.current(top);
      };
      const schedule = () => {
        if (!frame) frame = requestAnimationFrame(read);
      };

      read();
      const target: HTMLElement | Window = el ?? window;
      target.addEventListener('scroll', schedule, { passive: true });
      const observer = el ? new ResizeObserver(schedule) : null;
      if (el && observer) observer.observe(el);

      cleanup = () => {
        if (frame) cancelAnimationFrame(frame);
        target.removeEventListener('scroll', schedule);
        observer?.disconnect();
      };
    };

    const el = ref?.current ?? null;
    if (el || !ref) {
      setup(el);
    } else {
      // O ref do scroller pertence a um elemento pai e só é anexado depois
      // dos layout effects dos filhos. Espera o fim do commit para pegá-lo
      // em vez de cair no fallback da window e nunca mais reagir ao scroll.
      queueMicrotask(() => {
        if (!disposed) setup(ref.current);
      });
    }

    return () => {
      disposed = true;
      cleanup();
    };
  }, [ref]);
}

/** Booleano de "já rolou" para as top bars compactas. */
export function useScreenScrolled(threshold = 4): boolean {
  const [scrolled, setScrolled] = useState(false);
  useScreenScrollEffect((scrollTop) => {
    const next = scrollTop > threshold;
    setScrolled((current) => (current === next ? current : next));
  });
  return scrolled;
}

/** Rola a tela ativa (a de cima, no caso de telas sobrepostas). */
export function scrollActiveScreen(to: 'top' | 'bottom'): void {
  const all = document.querySelectorAll<HTMLElement>('[data-screen-scroller][data-screen-active="true"]');
  const el = all[all.length - 1];
  if (!el) {
    window.scrollTo({ top: to === 'top' ? 0 : document.documentElement.scrollHeight, behavior: 'smooth' });
    return;
  }
  el.scrollTo({ top: to === 'top' ? 0 : el.scrollHeight, behavior: 'smooth' });
}

/** Volta a tela atual para o topo (usado ao trocar o conteúdo de uma tela). */
export function scrollActiveScreenToTopInstant(): void {
  const all = document.querySelectorAll<HTMLElement>('[data-screen-scroller][data-screen-active="true"]');
  const el = all[all.length - 1];
  (el ?? document.documentElement).scrollTo({ top: 0 });
}
