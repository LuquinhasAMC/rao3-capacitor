import { Capacitor } from '@capacitor/core';

export async function lightHaptic(): Promise<void> {
  try {
    if (!Capacitor.isNativePlatform()) return;
    const { Haptics, ImpactStyle } = await import('@capacitor/haptics');
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch { /* sem haptics */ }
}
