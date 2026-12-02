// Pesquisa avançada espelhada no CO3/app do AO3 (/works/search).
// Campos de texto com vírgula viram listas (fandoms, personagens...).
// Ids numéricos verificados no HTML do formulário do AO3.
export interface SearchFilters {
  /** work_search[fandom_names] (vírgula separa vários). */
  fandom?: string;
  title?: string;
  creators?: string;
  /** work_search[revised_at] (texto livre, ex. ">2024-01-01"). */
  date?: string;
  /** work_search[complete]: null = todas, true = T, false = F. */
  complete?: boolean | null;
  /** work_search[crossover]: '' inclui, 'F' exclui, 'T' só crossovers. */
  crossover?: '' | 'F' | 'T';
  /** work_search[single_chapter]=1. */
  singleChapter?: boolean;
  /** work_search[word_count] (texto livre, ex. ">1000"). */
  wordCount?: string;
  /** work_search[language_id] (ex. 'en', 'ptBR', '' = qualquer). */
  language?: string;
  /** Id do rating (select único): 9 NR, 10 G, 11 T, 12 M, 13 E. */
  ratingId?: number | null;
  /** Ids de archive warnings (checkboxes). */
  warningIds?: number[];
  /** Ids de categoria: 116 F/F, 22 F/M, 21 Gen, 23 M/M, 2246 Multi, 24 Other. */
  categoryIds?: number[];
  /** work_search[character_names] (vírgula separa). */
  characters?: string;
  /** work_search[relationship_names] (vírgula separa). */
  relationships?: string;
  /** work_search[freeform_names] (vírgula separa). */
  additionalTags?: string;
  /** work_search[excluded_tag_names] (vírgula separa). */
  excluded?: string;
  hits?: string;
  kudos?: string;
  comments?: string;
  bookmarks?: string;
  /** Coluna de ordenação (valor direto do AO3, ex. 'revised_at', '_score'). */
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
}

export const DEFAULT_FILTERS: SearchFilters = { sortBy: 'revised_at', sortDirection: 'desc' };

export function hasActiveFilters(f: SearchFilters): boolean {
  return Boolean(
    f.fandom?.trim() ||
      f.title?.trim() ||
      f.creators?.trim() ||
      f.date?.trim() ||
      f.complete != null ||
      (f.crossover ?? '') !== '' ||
      f.singleChapter ||
      f.wordCount?.trim() ||
      (f.language ?? '') !== '' ||
      f.ratingId ||
      (f.warningIds?.length ?? 0) > 0 ||
      (f.categoryIds?.length ?? 0) > 0 ||
      f.characters?.trim() ||
      f.relationships?.trim() ||
      f.additionalTags?.trim() ||
      f.excluded?.trim() ||
      f.hits?.trim() ||
      f.kudos?.trim() ||
      f.comments?.trim() ||
      f.bookmarks?.trim(),
  );
}

/** Rótulos curtos por idioma para rating id. */
export const RATING_LABELS: Record<number, { en: string; pt: string }> = {
  9: { en: 'Not Rated', pt: 'Não avaliado' },
  10: { en: 'General', pt: 'Livre' },
  11: { en: 'Teen', pt: 'Adolescentes' },
  12: { en: 'Mature', pt: 'Maduro' },
  13: { en: 'Explicit', pt: 'Explícito' },
};

/** Rótulos curtos por idioma para archive warnings. */
export const WARNING_LABELS: Record<number, { en: string; pt: string }> = {  16: { en: 'No warnings', pt: 'Sem avisos' },
  14: { en: 'Chose not to warn', pt: 'Optou por não avisar' },
  17: { en: 'Graphic violence', pt: 'Violência gráfica' },
  18: { en: 'Major character death', pt: 'Morte de personagem' },
  19: { en: 'Non-con', pt: 'Non-con' },
  20: { en: 'Underage', pt: 'Menores' },
};

/** Código de categoria por id (F/F, M/M, ...). */
export const CATEGORY_LABELS: Record<number, string> = {
  116: 'F/F',
  22: 'F/M',
  21: 'Gen',
  23: 'M/M',
  2246: 'Multi',
  24: 'Other',
};

const SORT_WHITELIST = new Set([
  '_score',
  'authors_to_sort_on',
  'title_to_sort_on',
  'created_at',
  'revised_at',
  'word_count',
  'hits',
  'kudos_count',
  'comments_count',
  'bookmarks_count',
]);

/** Rótulo de ordenação -> work_search[sort_column]. '_score' = Best Match. */
export function mapSortColumn(sortBy: string | undefined): string | undefined {
  if (!sortBy) return undefined;
  if (sortBy === 'Best Match') return '_score';
  const known: Record<string, string> = {
    Kudos: 'kudos_count',
    Hits: 'hits',
    Words: 'word_count',
    Comments: 'comments_count',
    Bookmarks: 'bookmarks_count',
    Recent: 'revised_at',
    Newest: 'created_at',
  };
  if (known[sortBy]) return known[sortBy];
  if (SORT_WHITELIST.has(sortBy)) return sortBy;
  return undefined;
}

/** Opções de ordenação (valor direto do AO3). */
export const SORT_OPTIONS: { value: string; labelKey: string }[] = [
  { value: '_score', labelKey: 'search.sort_best' },
  { value: 'authors_to_sort_on', labelKey: 'search.sort_creator' },
  { value: 'title_to_sort_on', labelKey: 'search.sort_title' },
  { value: 'created_at', labelKey: 'search.sort_posted' },
  { value: 'revised_at', labelKey: 'search.sort_updated' },
  { value: 'word_count', labelKey: 'search.sort_words' },
  { value: 'hits', labelKey: 'search.sort_hits' },
  { value: 'kudos_count', labelKey: 'search.sort_kudos' },
  { value: 'comments_count', labelKey: 'search.sort_comments' },
  { value: 'bookmarks_count', labelKey: 'search.sort_bookmarks' },
];

/** Idiomas do formulário do AO3 (valor = work_search[language_id]). */
export const LANGUAGE_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'Any' },
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Español' },
  { value: 'fr', label: 'Français' },
  { value: 'de', label: 'Deutsch' },
  { value: 'ptBR', label: 'Português brasileiro' },
  { value: 'ptPT', label: 'Português europeu' },
  { value: 'ja', label: '日本語' },
  { value: 'zh', label: '中文-普通话 國語' },
  { value: 'ko', label: '한국어' },
  { value: 'ru', label: 'Русский' },
  { value: 'it', label: 'Italiano' },
  { value: 'ar', label: 'العربية' },
  { value: 'nl', label: 'Nederlands' },
  { value: 'pl', label: 'Polski' },
  { value: 'tr', label: 'Türkçe' },
  { value: 'vi', label: 'Tiếng Việt' },
  { value: 'id', label: 'Bahasa Indonesia' },
  { value: 'th', label: 'ไทย' },
  { value: 'fa', label: 'فارسی' },
  { value: 'he', label: 'עברית' },
  { value: 'hi', label: 'हिन्दी' },
  { value: 'bn', label: 'বাংলা' },
  { value: 'fil', label: 'Filipino' },
  { value: 'uk', label: 'українська' },
  { value: 'el', label: 'ελληνικά' },
  { value: 'ro', label: 'Română' },
  { value: 'hu', label: 'magyar' },
  { value: 'sv', label: 'Svenska' },
  { value: 'cs', label: 'Čeština' },
  { value: 'da', label: 'Dansk' },
  { value: 'fi', label: 'suomi' },
  { value: 'no', label: 'Norsk' },
  { value: 'ms', label: 'Bahasa Malaysia' },
  { value: 'hr', label: 'Hrvatski' },
  { value: 'ca', label: 'Català' },
  { value: 'et', label: 'Eesti' },
  { value: 'sk', label: 'Slovenčina' },
  { value: 'afr', label: 'Afrikaans' },
  { value: 'bg', label: 'Български' },
  { value: 'lv', label: 'Latviešu' },
  { value: 'lt', label: 'Lietuvių' },
  { value: 'slv', label: 'Slovenščina' },
  { value: 'sr', label: 'Srpski' },
  { value: 'sw', label: 'Kiswahili' },
  { value: 'ku', label: 'Kurdî' },
  { value: 'urd', label: 'اردو' },
  { value: 'ta', label: 'தமிழ்' },
  { value: 'tel', label: 'తెలుగు' },
  { value: 'pa', label: 'ਪੰਜਾਬੀ' },
  { value: 'ml', label: 'മലയാളം' },
  { value: 'kat', label: 'ქართული' },
  { value: 'hy', label: 'հայերեն' },
  { value: 'ht', label: 'Kreyòl ayisyen' },
  { value: 'ga', label: 'Gaeilge' },
  { value: 'cy', label: 'Cymraeg' },
  { value: 'ast', label: 'Asturianu' },
  { value: 'eu', label: 'Euskara' },
  { value: 'gl', label: 'Galego' },
  { value: 'br', label: 'Brezhoneg' },
  { value: 'eo', label: 'Esperanto' },
];
