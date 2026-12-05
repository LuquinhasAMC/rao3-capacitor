import { Language, Translation } from '@capacitor-mlkit/translation';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { idbDel, idbGet, idbKeys, idbSet } from './idb';
import { storage } from './storage';
import { hashParagraph } from '../utils/html';
import i18n from '../i18n';

// Tradução no aparelho via ML Kit (modelos ~30MB gerenciados pelo Play
// Services: download com progresso, inferência instantânea, offline depois
// de baixar). Sem downloads gigantes, sem travar o celular.
const TIDX_KEY = 'rao3.translations.index';
const MAX_TEXT_ENTRIES = 1500;
export const MODEL_ESTIMATE_MB = 30;

/**
 * Plugin local (Android) que baixa o modelo sem exigir Wi-Fi.
 * O plugin oficial usa DownloadConditions.requireWifi(), então o download
 * falhava em dados móveis; no iOS ele já permite conexão celular.
 */
interface TranslationDownloadPlugin {
  downloadModel(options: { language: string }): Promise<void>;
}
const translationDownload = registerPlugin<TranslationDownloadPlugin>('TranslationDownload');

function requireNative(): void {
  if (!Capacitor.isNativePlatform()) {
    throw new Error(i18n.t('errors.native_only'));
  }
}

function toLanguage(code: string): Language {
  if ((Object.values(Language) as string[]).includes(code)) return code as Language;
  throw new Error(i18n.t('errors.unsupported_language', { lang: code }));
}

/** Mapeia o nome do idioma do AO3 (ex.: "English") para o código. */
export function ao3LanguageToCode(name: string): string {
  const n = name.trim().toLowerCase();
  const map: Record<string, string> = {
    english: 'en',
    'inglês': 'en',
    'português': 'pt',
    portuguese: 'pt',
    'español': 'es',
    spanish: 'es',
    espanhol: 'es',
    'français': 'fr',
    french: 'fr',
    'francês': 'fr',
    deutsch: 'de',
    german: 'de',
    'alemão': 'de',
    italiano: 'it',
    italian: 'it',
    '日本語': 'ja',
    japanese: 'ja',
    'japonês': 'ja',
    '한국어': 'ko',
    korean: 'ko',
    coreano: 'ko',
    '中文': 'zh',
    chinese: 'zh',
    'chinês': 'zh',
    'русский': 'ru',
    russian: 'ru',
    russo: 'ru',
    'العربية': 'ar',
    arabic: 'ar',
    'árabe': 'ar',
    'हिन्दी': 'hi',
    hindi: 'hi',
    'híndi': 'hi',
    nederlands: 'nl',
    dutch: 'nl',
    'holandês': 'nl',
    polski: 'pl',
    polish: 'pl',
    'polonês': 'pl',
  };
  return map[n] ?? 'en';
}

export interface RichOutSegment {
  text: string;
  wrap: 'em' | 'strong' | null;
  href: string | null;
}
export interface RichOutBlock {
  tag: string;
  mediaHtml: string | null;
  segments: RichOutSegment[];
}

/** Traduz preservando a estrutura: imagens passam intactas, negrito/itálico
 * e links voltam nos mesmos trechos (cada segmento tem cache própria). */
/**
 * O tradutor devolve cada trecho sem os espaços das pontas. Como os trechos
 * viram elementos inline na mesma linha (itálico, negrito, links), juntá-los
 * sem devolver o espaço original colava as palavras. Guarda as bordas do
 * texto de origem em volta da tradução.
 */
function keepEdges(source: string, translated: string): string {
  const lead = /^\s*/.exec(source)?.[0] ?? '';
  const trail = /\s*$/.exec(source)?.[0] ?? '';
  return `${lead}${translated.trim()}${trail}`;
}

export async function translateBlocks(
  blocks: Array<{
    tag: string;
    mediaHtml: string | null;
    segments: Array<{ text: string; wrap: 'em' | 'strong' | null; href: string | null }>;
  }>,
  targetLang: string,
  sourceLang = 'en',
  onProgress?: (done: number, total: number) => void,
): Promise<RichOutBlock[]> {
  requireNative();
  let total = 0;
  for (const b of blocks) {
    if (b.mediaHtml != null) continue;
    for (const s of b.segments) {
      if (s.text !== '\n' && s.text.trim()) total++;
    }
  }
  total = Math.max(1, total);
  let done = 0;
  const out: RichOutBlock[] = [];
  for (const b of blocks) {
    if (b.mediaHtml != null) {
      out.push({ tag: b.tag, mediaHtml: b.mediaHtml, segments: [] });
      continue;
    }
    const segments: RichOutSegment[] = [];
    for (const s of b.segments) {
      if (s.text === '\n' || !s.text.trim()) {
        segments.push({ text: s.text, wrap: s.wrap, href: s.href });
        continue;
      }
      const key = `trs:${sourceLang}:${targetLang}:${hashParagraph(s.text)}`;
      const hit = await idbGet('kv', key);
      if (hit != null) {
        segments.push({ text: keepEdges(s.text, hit), wrap: s.wrap, href: s.href });
        done++;
        onProgress?.(done, total);
        continue;
      }
      const { text: t } = await Translation.translate({
        text: s.text,
        sourceLanguage: toLanguage(sourceLang),
        targetLanguage: toLanguage(targetLang),
      });
      segments.push({ text: keepEdges(s.text, t), wrap: s.wrap, href: s.href });
      await idbSet('kv', key, t);
      await trimTextCache(key);
      done++;
      onProgress?.(done, total);
    }
    out.push({ tag: b.tag, mediaHtml: null, segments });
  }
  return out;
}

/** Baixa o modelo do idioma (com progresso real via reconciliação). */
export async function ensureModel(lang: string): Promise<{ sizeMB: number }> {
  requireNative();
  const language = toLanguage(lang);
  // APKs antigos (e o iOS) não têm o plugin local: seguem pelo plugin oficial.
  if (Capacitor.isPluginAvailable('TranslationDownload')) {
    await translationDownload.downloadModel({ language });
  } else {
    await Translation.downloadModel({ language });
  }
  return { sizeMB: MODEL_ESTIMATE_MB };
}

/** Apaga o modelo + traduções cacheadas do idioma. */
export async function deleteLanguageData(lang: string): Promise<void> {
  try {
    requireNative();
    await Translation.deleteDownloadedModel({ language: toLanguage(lang) });
  } catch { /* segue (ex.: web ou já removido) */ }
  try {
    const prefix = `tr:`;
    const keys = await idbKeys('kv');
    await Promise.all(
      keys
        .filter((k) => k.startsWith(prefix) && k.includes(`:${lang}:`))
        .map((k) => idbDel('kv', k)),
    );
    const idx = (storage.get<string[]>(TIDX_KEY) ?? []).filter(
      (k) => !(k.startsWith(prefix) && k.includes(`:${lang}:`)),
    );
    storage.set(TIDX_KEY, idx);
  } catch { /* segue */ }
}

/** Idiomas com modelo presente no aparelho (fonte da verdade). */
export async function listNativeModels(): Promise<string[]> {
  requireNative();
  const { languages } = await Translation.getDownloadedModels();
  return [...languages] as string[];
}

async function trimTextCache(keepKey: string): Promise<void> {
  try {
    const idx = storage.get<string[]>(TIDX_KEY) ?? [];
    const next = [...idx.filter((k) => k !== keepKey), keepKey].slice(-MAX_TEXT_ENTRIES);
    const dropped = idx
      .filter((k) => k !== keepKey)
      .slice(0, Math.max(0, idx.length + 1 - MAX_TEXT_ENTRIES));
    storage.set(TIDX_KEY, next);
    await Promise.all(dropped.map((k) => idbDel('kv', k)));
  } catch { /* segue */ }
}
