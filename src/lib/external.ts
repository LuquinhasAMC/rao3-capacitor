import { AO3_URL, OTW_SUPPORT_URL } from '../constants/ao3';

/** Abre um link fora do app: navegador interno no Android, nova aba na web. */
export async function openExternal(url: string): Promise<void> {
  try {
    const { Browser } = await import('@capacitor/browser');
    await Browser.open({ url });
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

export const openOtw = (): Promise<void> => openExternal(OTW_SUPPORT_URL);

export const openAo3 = (): Promise<void> => openExternal(AO3_URL);
