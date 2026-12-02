import type { TranslationModelInfo } from '../types/translation';
// Modelos ML Kit (~30MB, gerenciados pelo Play Services, offline após baixar).
export const LANGUAGES: TranslationModelInfo[] = [
  { code: 'pt', label: 'Português', sizeMB: 30 },
  { code: 'en', label: 'Inglês', sizeMB: 30 },
  { code: 'es', label: 'Espanhol', sizeMB: 30 },
  { code: 'fr', label: 'Francês', sizeMB: 30 },
  { code: 'de', label: 'Alemão', sizeMB: 30 },
  { code: 'it', label: 'Italiano', sizeMB: 30 },
  { code: 'ja', label: 'Japonês', sizeMB: 30 },
  { code: 'ko', label: 'Coreano', sizeMB: 30 },
  { code: 'zh', label: 'Chinês Simplificado', sizeMB: 30 },
  { code: 'ru', label: 'Russo', sizeMB: 30 },
  { code: 'ar', label: 'Árabe', sizeMB: 30 },
  { code: 'hi', label: 'Hindi', sizeMB: 30 },
  { code: 'nl', label: 'Holandês', sizeMB: 30 },
  { code: 'pl', label: 'Polonês', sizeMB: 30 },
];
