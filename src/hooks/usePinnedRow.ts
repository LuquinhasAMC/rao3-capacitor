import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useScreenScrollEffect } from '../navigation/screen-scroll';

/**
 * Fileira sticky logo abaixo da topBar: marca `data-pinned="true"` no
 * elemento quando a rolagem a prende. Serve para trocar a linha divisória
 * de lugar (da topBar para baixo da fileira) sem re-render por pixel.
 *
 * Devolve um ref de callback: a fileira pode montar depois da tela (ex.: a
 * obra só mostra as abas depois de carregar), e aí a medição roda quando o
 * elemento existe de fato — não presa antes de rolar.
 */
export function usePinnedRow<T extends HTMLElement>() {
  const rowRef = useRef<T | null>(null);
  const pinAtRef = useRef(0);
  // Muda a cada montagem/desmontagem do elemento, para remedeir e reaplicar
  // o estado inicial da linha mesmo quando ela entra depois da tela.
  const [attached, setAttached] = useState(0);

  const setRow = useCallback((el: T | null) => {
    rowRef.current = el;
    setAttached((n) => n + 1);
  }, []);

  const mark = useCallback((el: T, scrollTop: number) => {
    const pinned = scrollTop >= pinAtRef.current - 0.5;
    const next = pinned ? 'true' : 'false';
    if (el.dataset.pinned !== next) el.dataset.pinned = next;
  }, []);

  useLayoutEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const measure = () => {
      const scroller = el.closest<HTMLElement>('[data-screen-scroller]');
      const stickyTop = parseFloat(getComputedStyle(el).top) || 0;
      const topInContent =
        el.getBoundingClientRect().top -
        (scroller?.getBoundingClientRect().top ?? 0) +
        (scroller?.scrollTop ?? 0);
      pinAtRef.current = Math.max(0, topInContent - stickyTop);
      mark(el, scroller?.scrollTop ?? 0);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [attached, mark]);

  useScreenScrollEffect((scrollTop) => {
    const el = rowRef.current;
    if (!el) return;
    mark(el, scrollTop);
  });

  return setRow;
}
