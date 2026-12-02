import { create } from 'zustand';
import { storage } from '../services/storage';
import { STORE_KEYS } from '../constants/cache';

export type ThemeMode = 'auto' | 'light' | 'dark' | 'amoled';
export type ExplicitDisplay = 'show' | 'blur' | 'hide';
interface SettingsState {
  themeMode: ThemeMode; dataSaverMode: boolean;
  defaultTranslationLanguage: string;
  explicitDisplay: ExplicitDisplay; contentWarnings: boolean;
  /** Desliga blur, fades e transições não essenciais da interface. */
  interfaceEffects: boolean;
  /** Desliga os gestos horizontais de trocar aba e voltar arrastando. */
  screenGestures: boolean;
  /** Apresentação + configurações iniciais já concluídas. */
  onboarded: boolean;
  setThemeMode: (m: ThemeMode) => void; toggleDataSaver: () => void;
  setDefaultLang: (c: string) => void;
  setExplicitDisplay: (m: ExplicitDisplay) => void; toggleContentWarnings: () => void;
  toggleInterfaceEffects: () => void; toggleScreenGestures: () => void;
  finishOnboarding: () => void;
}
const saved = storage.get<Partial<SettingsState>>(STORE_KEYS.settings) ?? {};
function persist(s: SettingsState): void {
  storage.set(STORE_KEYS.settings, {
    themeMode: s.themeMode, dataSaverMode: s.dataSaverMode,
    defaultTranslationLanguage: s.defaultTranslationLanguage, explicitDisplay: s.explicitDisplay,
    contentWarnings: s.contentWarnings, interfaceEffects: s.interfaceEffects,
    screenGestures: s.screenGestures, onboarded: s.onboarded,
  });
}
export const useSettingsStore = create<SettingsState>((set, get) => ({
  themeMode: saved.themeMode ?? 'auto', dataSaverMode: saved.dataSaverMode ?? false,
  defaultTranslationLanguage: saved.defaultTranslationLanguage ?? 'pt',
  explicitDisplay: saved.explicitDisplay ?? 'show', contentWarnings: saved.contentWarnings ?? true,
  interfaceEffects: saved.interfaceEffects ?? true, screenGestures: saved.screenGestures ?? true,
  onboarded: saved.onboarded ?? false,
  setThemeMode: (m) => { set({ themeMode: m }); persist(get()); applyTheme(m); },
  toggleDataSaver: () => { set((s) => ({ dataSaverMode: !s.dataSaverMode })); persist(get()); },
  setDefaultLang: (c) => { set({ defaultTranslationLanguage: c }); persist(get()); },
  setExplicitDisplay: (m) => { set({ explicitDisplay: m }); persist(get()); },
  toggleContentWarnings: () => { set((s) => ({ contentWarnings: !s.contentWarnings })); persist(get()); },
  toggleInterfaceEffects: () => {
    set((s) => ({ interfaceEffects: !s.interfaceEffects }));
    persist(get());
    applyInterfaceEffects(get().interfaceEffects);
  },
  toggleScreenGestures: () => { set((s) => ({ screenGestures: !s.screenGestures })); persist(get()); },
  finishOnboarding: () => { set({ onboarded: true }); persist(get()); },
}));
export function applyInterfaceEffects(enabled: boolean): void {
  document.documentElement.dataset.effects = enabled ? 'on' : 'off';
}
export function interfaceEffectsEnabled(): boolean {
  return useSettingsStore.getState().interfaceEffects;
}
export function screenGesturesEnabled(): boolean {
  return useSettingsStore.getState().screenGestures;
}
export function isDarkLike(mode: ThemeMode): boolean {
  if (mode === 'dark' || mode === 'amoled') return true;
  if (mode === 'light') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}
export function applyTheme(mode: ThemeMode): void {
  document.documentElement.classList.toggle('dark', isDarkLike(mode));
  document.documentElement.classList.toggle('amoled', mode === 'amoled');
}
export function initTheme(): void {
  const prefs = storage.get<Partial<SettingsState>>(STORE_KEYS.settings) ?? {};
  applyTheme(prefs.themeMode ?? 'auto');
  applyInterfaceEffects(prefs.interfaceEffects ?? true);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    const m = useSettingsStore.getState().themeMode;
    if (m === 'auto') applyTheme('auto');
  });
}
