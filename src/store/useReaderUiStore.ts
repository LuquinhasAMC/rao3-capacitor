import { create } from 'zustand';

interface ReaderUiState {
  fullscreen: boolean;
  setFullscreen: (v: boolean) => void;
}

/** Fullscreen da leitura = só esconde os controles (topBar/bottomBar). */
export const useReaderUiStore = create<ReaderUiState>((set) => ({
  fullscreen: false,
  setFullscreen: (fullscreen) => set({ fullscreen }),
}));
