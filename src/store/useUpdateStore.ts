import { create } from 'zustand';
import { APP_VERSION } from '../constants/version';
import { STORE_KEYS } from '../constants/cache';
import { storage } from '../services/storage';
import { fetchLatestRelease, isNewerVersion, type ReleaseInfo } from '../services/update';

export type UpdateStatus = 'idle' | 'checking' | 'available' | 'latest' | 'none' | 'error';

interface UpdateState {
  status: UpdateStatus;
  release: ReleaseInfo | null;
  checkedAt: number | null;
  /** Versão nova achada na abertura do app e ainda não dispensada. */
  promptVersion: string | null;
  /** `prompt` só é usado na verificação de abertura (mostra o modal). */
  check: (options?: { prompt?: boolean }) => Promise<void>;
  dismissPrompt: () => void;
}

/** Versão que a pessoa já viu e escolheu não atualizar agora. */
function dismissedVersion(): string | null {
  const raw = storage.get<string>(STORE_KEYS.updateDismissed);
  return typeof raw === 'string' ? raw : null;
}

let inFlight: Promise<void> | null = null;

export const useUpdateStore = create<UpdateState>((set, get) => ({
  status: 'idle',
  release: null,
  checkedAt: null,
  promptVersion: null,
  check: (options) => {
    // Duas chamadas (abertura + botão da tela Sobre) compartilham a mesma busca.
    if (inFlight) return inFlight;
    const prompt = options?.prompt ?? false;
    set({ status: 'checking' });
    inFlight = fetchLatestRelease()
      .then((release) => {
        if (!release || !release.version) {
          set({ status: 'none', release: null, checkedAt: Date.now() });
          return;
        }
        const available = isNewerVersion(release.version, APP_VERSION);
        const shouldPrompt = available && prompt && dismissedVersion() !== release.version;
        set({
          status: available ? 'available' : 'latest',
          release,
          checkedAt: Date.now(),
          promptVersion: shouldPrompt ? release.version : get().promptVersion,
        });
      })
      .catch(() => set({ status: 'error', checkedAt: Date.now() }))
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  },
  dismissPrompt: () => {
    const version = get().promptVersion;
    if (version) storage.set(STORE_KEYS.updateDismissed, version);
    set({ promptVersion: null });
  },
}));
