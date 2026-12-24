import { create } from 'zustand';
import { storage } from '../services/storage';
import { STORE_KEYS } from '../constants/cache';
import { DEFAULT_FILTERS, type SearchFilters } from '../types/filters';

const HISTORY_MAX = 20;
const PRESETS_MAX = 50;

/** Pesquisa avançada predefinida: campos salvos para reutilizar depois. */
export type SearchPreset = {
  id: string;
  name: string;
  anyField: string;
  filters: SearchFilters;
  createdAt: number;
};

interface ExploreState {
  /** Texto digitado na busca simples (não dispara busca sozinho). */
  query: string;
  /** Consulta efetivamente executada (botão Buscar). */
  submittedQuery: string;
  /** Parâmetros da pesquisa avançada da busca em vigor. */
  filters: SearchFilters;
  searchHistory: string[];
  /** Pesquisas avançadas predefinidas salvas pelo usuário. */
  searchPresets: SearchPreset[];
  setQuery: (q: string) => void;
  /** Busca simples: vale por si só e limpa a avançada anterior. */
  submitQuery: () => void;
  /** Pesquisa avançada: busca própria (com o próprio campo livre), mesmo destino. */
  submitAdvanced: (anyField: string, filters: SearchFilters) => void;
  setFilters: (f: SearchFilters) => void;
  resetFilters: () => void;
  removeHistoryAt: (q: string) => void;
  clearHistory: () => void;
  /** Salva os campos atuais como uma pesquisa avançada predefinida. */
  savePreset: (name: string, anyField: string, filters: SearchFilters) => void;
  removePresetAt: (id: string) => void;
  renamePreset: (id: string, name: string) => void;
  updatePreset: (id: string, anyField: string, filters: SearchFilters) => void;
}

const loadHistory = (): string[] => storage.get<string[]>(STORE_KEYS.searchHistory) ?? [];
const loadPresets = (): SearchPreset[] => storage.get<SearchPreset[]>(STORE_KEYS.searchPresets) ?? [];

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
  searchPresets: loadPresets(),
  setQuery: (query) => set({ query }),
  submitQuery: () => {
    const q = get().query.trim();
    set({ submittedQuery: q, filters: DEFAULT_FILTERS });
    if (!q) return;
    set({ searchHistory: pushHistory(q, get().searchHistory) });
  },
  submitAdvanced: (anyField, filters) => {
    const q = anyField.trim();
    // Não mexe no campo da busca simples: cada tela guarda o próprio texto.
    set({ submittedQuery: q, filters });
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
  savePreset: (name, anyField, filters) => {
    const preset: SearchPreset = {
      id: `p${Date.now().toString(36)}`,
      name,
      anyField,
      filters,
      createdAt: Date.now(),
    };
    const next = [preset, ...get().searchPresets].slice(0, PRESETS_MAX);
    storage.set(STORE_KEYS.searchPresets, next);
    set({ searchPresets: next });
  },
  removePresetAt: (id) => {
    const next = get().searchPresets.filter((p) => p.id !== id);
    storage.set(STORE_KEYS.searchPresets, next);
    set({ searchPresets: next });
  },
  renamePreset: (id, name) => {
    const next = get().searchPresets.map((p) => (p.id === id ? { ...p, name } : p));
    storage.set(STORE_KEYS.searchPresets, next);
    set({ searchPresets: next });
  },
  updatePreset: (id, anyField, filters) => {
    const next = get().searchPresets.map((p) =>
      p.id === id ? { ...p, anyField, filters } : p,
    );
    storage.set(STORE_KEYS.searchPresets, next);
    set({ searchPresets: next });
  },
}));
