import { useSyncExternalStore } from 'react';

/**
 * Telas de tablet/monitor: a navegação vira trilho flutuante à esquerda.
 *
 * Largura sozinha não serve: um celular deitado também passa de 600px de
 * largura e não tem espaço vertical para o trilho. Por isso a altura também
 * entra na conta — é o mesmo breakpoint usado em `index.css`.
 */
export const WIDE_NAV_QUERY = '(min-width: 600px) and (min-height: 600px)';

export function useWideNav(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(WIDE_NAV_QUERY);
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    },
    () => window.matchMedia(WIDE_NAV_QUERY).matches,
  );
}
