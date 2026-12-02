import { storage } from './storage';
import { idbClear, idbGet, idbSet } from './idb';
import { CACHE, STORE_KEYS } from '../constants/cache';

interface Entry<T> { value: T; expiresAt: number; }

function read<T>(key: string): T | null {
  const e = storage.get<Entry<T>>(STORE_KEYS.cachePrefix + key);
  if (!e) return null;
  if (Date.now() > e.expiresAt) { storage.remove(STORE_KEYS.cachePrefix + key); return null; }
  return e.value;
}
function write<T>(key: string, value: T, ttlMs: number): void {
  storage.set(STORE_KEYS.cachePrefix + key, { value, expiresAt: Date.now() + ttlMs } satisfies Entry<T>);
}

export const cache = {
  // Capítulos ficam no IndexedDB (páginas inteiras não cabem na cota do
  // localStorage junto com histórico/favoritos). O índice segue no
  // localStorage só para contagem/limpeza.
  getChapter: (id: string) => idbGet('chapters', `chapter:${id}`),
  setChapter: (id: string, html: string) => {
    const idx = storage.get<string[]>(STORE_KEYS.chapterIndex) ?? [];
    if (!idx.includes(id)) storage.set(STORE_KEYS.chapterIndex, [...idx, id].slice(-500));
    return idbSet('chapters', `chapter:${id}`, html);
  },
  getSearch: (key: string) => read<unknown>(`search:${key}`),
  setSearch: (key: string, v: unknown) => write(`search:${key}`, v, CACHE.searchTTLms),
  getWork: (id: string) => read<unknown>(`work:${id}`),
  setWork: (id: string, v: unknown) => write(`work:${id}`, v, CACHE.workTTLms),
  getTrending: () => read<unknown>('trending'),
  setTrending: (v: unknown) => write('trending', v, CACHE.trendingTTLms),
  chapterCount: () => (storage.get<string[]>(STORE_KEYS.chapterIndex) ?? []).length,
  clearChapters: async () => {
    const idx = storage.get<string[]>(STORE_KEYS.chapterIndex) ?? [];
    await idbClear('chapters');
    // Legado: limpa restos da época do cache em localStorage, se existirem.
    idx.forEach((id) => storage.remove(STORE_KEYS.cachePrefix + `chapter:${id}`));
    storage.remove(STORE_KEYS.chapterIndex);
  },
};
