import { useLayoutEffect, useRef } from 'react';
import { useBottomBarActionStore, type BottomBarAction } from '../store/useBottomBarActionStore';

/**
 * Registra as ações da barra flutuante a partir de uma tela que só monta os
 * dados depois de carregar. Só registra quando `show` é verdadeiro (ex.: a
 * obra depois de rolar a página); ao esconder ou sair, limpa as ações.
 */
export function BottomActionsBridge({
  show,
  items,
  version,
}: {
  show: boolean;
  items: BottomBarAction[];
  /** Muda quando um rótulo/ícone muda, para registrar a lista atualizada. */
  version: string;
}) {
  const setActions = useBottomBarActionStore((s) => s.setActions);
  const clearActions = useBottomBarActionStore((s) => s.clearActions);
  const itemsRef = useRef(items);
  useLayoutEffect(() => {
    itemsRef.current = items;
  });
  useLayoutEffect(() => {
    if (!show) return;
    const list = itemsRef.current;
    setActions(list);
    return () => clearActions(list);
    // `version` entra para trocar a lista quando um botão muda de estado.
  }, [show, version, setActions, clearActions]);
  return null;
}
