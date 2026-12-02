import { create } from 'zustand';
import { storage } from '../services/storage';
import { STORE_KEYS } from '../constants/cache';
import type { DownloadedModel } from '../types/translation';
import {
  MODEL_ESTIMATE_MB,
  deleteLanguageData,
  ensureModel,
  listNativeModels,
  translateBlocks as translateBlocksSvc,
} from '../services/translator';
import type { RichBlock } from '../utils/html';
import type { RichOutBlock } from '../services/translator';
import { LANGUAGES } from '../constants/languages';
import i18n from '../i18n';

interface TranslationState {
  downloadedModels: Record<string, DownloadedModel>;
  /** Idiomas que o usuário mandou remover. O ML Kit pode continuar
   *  reportando modelos de fábrica (ex.: inglês); esta lista impede que a
   *  reconciliação os traga de volta para a interface. */
  removedModels: string[];
  downloading: Record<string, boolean>;
  downloadModel: (code: string) => Promise<void>;
  deleteModel: (code: string) => Promise<void>;
  translateBlocks: (
    blocks: RichBlock[],
    lang: string,
    sourceLang?: string,
    onProgress?: (done: number, total: number) => void,
  ) => Promise<RichOutBlock[]>;
  reconcileModels: () => Promise<void>;
}
const savedModels = storage.get<Record<string, DownloadedModel>>(STORE_KEYS.models) ?? {};
const savedRemoved = storage.get<string[]>(STORE_KEYS.removedModels) ?? [];
const persistModels = (m: Record<string, DownloadedModel>): void => storage.set(STORE_KEYS.models, m);
const persistRemoved = (codes: string[]): void => storage.set(STORE_KEYS.removedModels, codes);

export const useTranslationStore = create<TranslationState>((set, get) => ({
  downloadedModels: savedModels,
  removedModels: savedRemoved,
  downloading: {},
  downloadModel: async (code) => {
    if (get().downloading[code] !== undefined) return;
    set((s) => ({ downloading: { ...s.downloading, [code]: true } }));
    try {
      const { sizeMB } = await ensureModel(code);
      const removed = get().removedModels.filter((c) => c !== code);
      const next = {
        ...get().downloadedModels,
        [code]: { code, sizeMB, downloadedAt: new Date().toISOString() },
      };
      persistModels(next);
      persistRemoved(removed);
      set((s) => {
        const d = { ...s.downloading };
        delete d[code];
        return { downloadedModels: next, removedModels: removed, downloading: d };
      });
    } catch (e) {
      set((s) => {
        const d = { ...s.downloading };
        delete d[code];
        return { downloading: d };
      });
      throw e;
    }
  },
  deleteModel: async (code) => {
    try {
      await deleteLanguageData(code);
    } catch { /* segue: a remoção da interface vale mesmo se o ML Kit negar */ }
    const next = { ...get().downloadedModels };
    delete next[code];
    const removed = Array.from(new Set([...get().removedModels, code]));
    persistModels(next);
    persistRemoved(removed);
    set({ downloadedModels: next, removedModels: removed });
  },
  translateBlocks: async (blocks, lang, sourceLang = 'en', onProgress?) => {
    if (!get().downloadedModels[lang]) {
      throw new Error(i18n.t('chapter.no_translation_models'));
    }
    return translateBlocksSvc(blocks, lang, sourceLang, onProgress);
  },
  reconcileModels: async () => {
    // Fonte da verdade = aparelho, menos o que o usuário removeu de propósito.
    let native: string[];
    try {
      native = await listNativeModels();
    } catch {
      return;
    }
    const removed = new Set(get().removedModels);
    const keep = new Set(native.filter((code) => !removed.has(code)));
    const next: Record<string, DownloadedModel> = {};
    for (const [code, m] of Object.entries(get().downloadedModels)) {
      if (keep.has(code)) next[code] = m;
    }
    for (const code of native) {
      if (!next[code] && !removed.has(code) && LANGUAGES.some((l) => l.code === code)) {
        next[code] = { code, sizeMB: MODEL_ESTIMATE_MB, downloadedAt: new Date().toISOString() };
      }
    }
    persistModels(next);
    set({ downloadedModels: next });
  },
}));
