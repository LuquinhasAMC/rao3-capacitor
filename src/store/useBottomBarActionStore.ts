import { create } from 'zustand';
import type { ReactNode } from 'react';

/** Botão da barra de ações flutuante que fica ao lado da bottomBar. */
export type BottomBarAction = {
  id: string;
  /** Rota dona da ação: fora dela a barra some na hora da navegação. */
  path: string;
  /** Texto acessível e rótulo completo (barra inferior). */
  label: string;
  /** Rótulo curto para o trilho lateral, onde o chip é estreito. */
  shortLabel?: string;
  icon: ReactNode;
  onPress: () => void;
  /** Botão com aparência destrutiva (ex.: excluir). */
  destructive?: boolean;
};

interface BottomBarActionState {
  actions: BottomBarAction[];
  setActions: (actions: BottomBarAction[]) => void;
  /** Limpa só se a lista ainda for a mesma registrada (evita que a saída
   *  atrasada de uma tela apague as ações de outra instância mais nova). */
  clearActions: (registered: BottomBarAction[]) => void;
}

/**
 * A tela interna registra aqui as próprias ações (ex.: Limpar / Aplicar da
 * pesquisa avançada). A BottomNav é irmã da pilha de telas, então a store
 * é o canal entre as duas. Ao desmontar, a tela limpa a lista.
 */
export const useBottomBarActionStore = create<BottomBarActionState>((set) => ({
  actions: [],
  setActions: (actions) => set({ actions }),
  clearActions: (registered) =>
    set((s) => (s.actions === registered ? { actions: [] } : s)),
}));
