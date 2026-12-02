import { Capacitor } from '@capacitor/core';

export async function shareText(text: string): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      const { Share } = await import('@capacitor/share');
      await Share.share({ text });
      return;
    }
  } catch { /* fallback abaixo */ }
  const nav = navigator as Navigator & { share?: (d: { text: string }) => Promise<void>; clipboard?: { writeText: (s: string) => Promise<void> } };
  if (typeof nav.share === 'function') {
    try { await nav.share({ text }); } catch { /* cancelado pelo usuário */ }
    return;
  }
  try { await nav.clipboard?.writeText(text); } catch { /* sem clipboard */ }
}
