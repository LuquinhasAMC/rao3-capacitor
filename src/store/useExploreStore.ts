import { create } from 'zustand';
import { storage } from '../services/storage';
import { STORE_KEYS } from '../constants/cache';
import { DEFAULT_FILTERS, type SearchFilters } from '../types/filters';

const HISTORY_MAX = 20;

interface ExploreState {
  /** Texto digitado na busca simples (não dispara busca sozinho). */
  query: string;
  /** Consulta efetivamente executada (botão Buscar). */
  submittedQuery: string;
  /** Parâmetros da pesquisa avançada da busca em vigor. */
  filters: SearchFilters;
  searchHistory: string[];
  setQuery: (q: string) => void;
  /** Busca simples: vale por si só e limpa a avançada anterior. */
  submitQuery: () => void;
  /** Pesquisa avançada: busca própria (com o próprio campo livre), mesmo destino. */
  submitAdvanced: (anyField: string, filters: SearchFilters) => void;
  setFilters: (f: SearchFilters) => void;
  resetFilters: () => void;
  removeHistoryAt: (q: string) => void;
  clearHistory: () => void;
}

const loadHistory = (): string[] => storage.get<string[]>(STORE_KEYS.searchHistory) ?? [];

const pushHistory = (q: string, hist: string[]): string[] => {
  const next = [q, ...hist.filter((h) => h !== q)].slice(0, HISTORY_MAX);
  storage.set(STORE_KEYS.searchHistory, next);
  return next;
};

export const useExploreStore = create<ExploreState>((set, get) => ({
  query: '',
  submittedQuery: '',
  filters: DEFAULT_FILTERS,
  searchHistory: loadHistory(),
  setQuery: (query) => set({ query }),
  submitQuery: () => {
    const q = get().query.trim();
    set({ submittedQuery: q, filters: DEFAULT_FILTERS });
    if (!q) return;
    set({ searchHistory: pushHistory(q, get().searchHistory) });
  },
  submitAdvanced: (anyField, filters) => {
    const q = anyField.trim();
    set({ query: anyField, submittedQuery: q, filters });
    if (!q) return;
    set({ searchHistory: pushHistory(q, get().searchHistory) });
  },
  setFilters: (filters) => set({ filters }),
  resetFilters: () => set({ filters: DEFAULT_FILTERS }),
  removeHistoryAt: (q) => {
    const hist = get().searchHistory.filter((h) => h !== q);
    storage.set(STORE_KEYS.searchHistory, hist);
    set({ searchHistory: hist });
  },
  clearHistory: () => {
    storage.remove(STORE_KEYS.searchHistory);
    set({ searchHistory: [] });
  },
}));
