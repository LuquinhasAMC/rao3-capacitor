import { create } from 'zustand';
import { storage } from '../services/storage';
import { idbDel } from '../services/idb';
import { STORE_KEYS } from '../constants/cache';
import type { OfflineWork, Work } from '../types/work';
import type { ReadingProgress } from '../types/chapter';
import { nowIso } from '../utils/format';

/** Conteúdo de um arquivo de backup exportado pelo app. */
export interface BackupPayload {
  favorites?: string[];
  favoriteWorks?: Record<string, Work>;
  history?: ReadingProgress[];
}

export interface ImportResult {
  favorites: number;
  history: number;
}

interface WorkState {
  favorites: string[];
  favoriteWorks: Record<string, Work>;
  history: ReadingProgress[];
  offline: Record<string, OfflineWork>;
  addToFavorites: (w: Work) => void;
  removeFromFavorites: (id: string) => void;
  isFavorite: (id: string) => boolean;
  updateReadingProgress: (p: ReadingProgress) => void;
  clearHistory: (id?: string) => void;
  setOffline: (w: OfflineWork) => void;
  removeOffline: (id: string) => void;
  /** Apaga capítulos específicos de uma obra baixada (some a obra se sobrar nenhum). */
  removeOfflineChapters: (id: string, chapterIds: string[]) => void;
  importData: (data: BackupPayload, mode: 'merge' | 'replace') => ImportResult;
}
const load = <T,>(k: string, fb: T): T => storage.get<T>(k) ?? fb;

export const useWorkStore = create<WorkState>((set, get) => ({
  favorites: load<string[]>(STORE_KEYS.favoritesIds, []),
  favoriteWorks: load<Record<string, Work>>(STORE_KEYS.favoritesMap, {}),
  history: load<ReadingProgress[]>(STORE_KEYS.history, []),
  offline: load<Record<string, OfflineWork>>(STORE_KEYS.offline, {}),
  addToFavorites: (work) => {
    const { favorites, favoriteWorks } = get();
    if (favorites.includes(work.id)) return;
    const nf = [...favorites, work.id];
    const nm = { ...favoriteWorks, [work.id]: work };
    storage.set(STORE_KEYS.favoritesIds, nf);
    storage.set(STORE_KEYS.favoritesMap, nm);
    set({ favorites: nf, favoriteWorks: nm });
  },
  removeFromFavorites: (id) => {
    const { favorites, favoriteWorks } = get();
    const nf = favorites.filter((f) => f !== id);
    const nm = { ...favoriteWorks };
    delete nm[id];
    storage.set(STORE_KEYS.favoritesIds, nf);
    storage.set(STORE_KEYS.favoritesMap, nm);
    set({ favorites: nf, favoriteWorks: nm });
  },
  isFavorite: (id) => get().favorites.includes(id),
  updateReadingProgress: (p) => {
    const prev = get().history.find((h) => h.workId === p.workId);
    const entry = {
      ...p,
      lastReadAt: nowIso(),
      ...(p.chapterProgress || prev?.chapterProgress
        ? { chapterProgress: { ...(prev?.chapterProgress ?? {}), ...(p.chapterProgress ?? {}) } }
        : {}),
    };
    const hist = [entry, ...get().history.filter((h) => h.workId !== p.workId)].slice(0, 100);
    storage.set(STORE_KEYS.history, hist);
    set({ history: hist });
  },
  clearHistory: (id) => {
    const hist = id ? get().history.filter((h) => h.workId !== id) : [];
    storage.set(STORE_KEYS.history, hist);
    set({ history: hist });
  },
  setOffline: (w) => {
    const nm = { ...get().offline, [w.id]: w };
    storage.set(STORE_KEYS.offline, nm);
    set({ offline: nm });
  },
  removeOffline: (id) => {
    const entry = get().offline[id];
    const nm = { ...get().offline };
    delete nm[id];
    storage.set(STORE_KEYS.offline, nm);
    set({ offline: nm });
    // Apaga os capítulos baixados junto (não mexe nos favoritos).
    if (entry) {
      void Promise.all(entry.chapterIds.map((ch) => idbDel('chapters', `chapter:${id}:${ch}`))).catch(() => undefined);
    }
  },
  removeOfflineChapters: (id, chapterIds) => {
    const entry = get().offline[id];
    if (!entry) return;
    const removing = chapterIds.filter((ch) => entry.chapterIds.includes(ch));
    if (removing.length === 0) return;
    // Apaga o conteúdo baixado desses capítulos, não só o registro.
    void Promise.all(removing.map((ch) => idbDel('chapters', `chapter:${id}:${ch}`))).catch(() => undefined);
    const remaining = entry.chapterIds.filter((ch) => !removing.includes(ch));
    if (remaining.length === 0) {
      get().removeOffline(id);
      return;
    }
    const chapterTitles = { ...(entry.chapterTitles ?? {}) };
    const chapterNumbers = { ...(entry.chapterNumbers ?? {}) };
    removing.forEach((ch) => {
      delete chapterTitles[ch];
      delete chapterNumbers[ch];
    });
    get().setOffline({
      ...entry,
      chapterIds: remaining,
      nChapters: remaining.length,
      chapterTitles,
      chapterNumbers,
    });
  },
  importData: (data, mode) => {
    const { favorites, favoriteWorks, history } = get();
    const importedWorks = data.favoriteWorks ?? {};
    // Favoritos sem os dados da obra não teriam como aparecer na lista.
    const importedFavs = (data.favorites ?? []).filter(
      (id) => !!importedWorks[id] || !!favoriteWorks[id],
    );

    let nf: string[];
    const nm: Record<string, Work> = mode === 'replace' ? {} : { ...favoriteWorks };
    let nh: ReadingProgress[];

    if (mode === 'replace') {
      nf = Array.from(new Set(importedFavs));
      for (const id of nf) {
        const w = importedWorks[id] ?? favoriteWorks[id];
        if (w) nm[id] = w;
      }
      nh = (data.history ?? []).slice(0, 100);
    } else {
      nf = Array.from(new Set([...favorites, ...importedFavs]));
      for (const id of nf) {
        const w = importedWorks[id];
        if (w && !nm[id]) nm[id] = w;
      }
      const byId = new Map<string, ReadingProgress>();
      for (const h of [...history, ...(data.history ?? [])]) {
        const prev = byId.get(h.workId);
        if (!prev || (h.lastReadAt ?? '') > (prev.lastReadAt ?? '')) byId.set(h.workId, h);
      }
      nh = Array.from(byId.values())
        .sort((a, b) => ((a.lastReadAt ?? '') < (b.lastReadAt ?? '') ? 1 : -1))
        .slice(0, 100);
    }

    storage.set(STORE_KEYS.favoritesIds, nf);
    storage.set(STORE_KEYS.favoritesMap, nm);
    storage.set(STORE_KEYS.history, nh);
    set({ favorites: nf, favoriteWorks: nm, history: nh });
    return { favorites: nf.length, history: nh.length };
  },
}));
