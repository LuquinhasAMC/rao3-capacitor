// Storage local (localStorage; persiste no WebView do Capacitor).
export const storage = {
  get<T>(key: string): T | null {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch { return null; }
  },
  set(key: string, value: unknown): void {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* quota cheia */ }
  },
  remove(key: string): void {
    try { localStorage.removeItem(key); } catch { /* ignorar */ }
  },
};
