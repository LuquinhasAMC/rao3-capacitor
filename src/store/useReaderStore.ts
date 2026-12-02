import { create } from 'zustand';
import { storage } from '../services/storage';
import { STORE_KEYS } from '../constants/cache';

export type ReaderFont = 'system' | 'serif' | 'mono';
interface ReaderState {
  fontSize: number; fontFamily: ReaderFont; lineHeight: number;
  textAlign: 'justify' | 'left'; showWordCount: boolean; keepAwake: boolean;
  /** Inverte as direções do arraste de capítulo (bolinha do rodapé). */
  swipeInverted: boolean;
  setFontSize: (n: number) => void; setFontFamily: (f: ReaderFont) => void;
  setLineHeight: (n: number) => void; toggleAlign: () => void; toggleWordCount: () => void;
  toggleKeepAwake: () => void; toggleSwipeInverted: () => void;
}
const saved = storage.get<Partial<ReaderState>>(STORE_KEYS.reader) ?? {};
function persist(s: ReaderState): void {
  storage.set(STORE_KEYS.reader, { fontSize: s.fontSize, fontFamily: s.fontFamily, lineHeight: s.lineHeight, textAlign: s.textAlign, showWordCount: s.showWordCount, keepAwake: s.keepAwake, swipeInverted: s.swipeInverted });
}
export const useReaderStore = create<ReaderState>((set, get) => ({
  fontSize: saved.fontSize ?? 17, fontFamily: (saved.fontFamily as ReaderFont) ?? 'system',
  lineHeight: saved.lineHeight ?? 1.7, textAlign: (saved.textAlign as ReaderState['textAlign']) ?? 'justify',
  showWordCount: saved.showWordCount ?? true, keepAwake: saved.keepAwake ?? false,
  swipeInverted: saved.swipeInverted ?? false,
  setFontSize: (n) => { set({ fontSize: Math.min(26, Math.max(13, n)) }); persist(get()); },
  setFontFamily: (f) => { set({ fontFamily: f }); persist(get()); },
  setLineHeight: (n) => { set({ lineHeight: Math.min(2, Math.max(1.3, n)) }); persist(get()); },
  toggleAlign: () => { set((s) => ({ textAlign: s.textAlign === 'justify' ? 'left' : 'justify' })); persist(get()); },
  toggleWordCount: () => { set((s) => ({ showWordCount: !s.showWordCount })); persist(get()); },
  toggleKeepAwake: () => { set((s) => ({ keepAwake: !s.keepAwake })); persist(get()); },
  toggleSwipeInverted: () => { set((s) => ({ swipeInverted: !s.swipeInverted })); persist(get()); },
}));
export function readerFontStack(f: ReaderFont): string {
  if (f === 'serif') return 'Georgia, "Times New Roman", serif';
  if (f === 'mono') return 'ui-monospace, Menlo, Consolas, monospace';
  return 'system-ui, sans-serif';
}
