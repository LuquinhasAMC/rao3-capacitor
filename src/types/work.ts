export type WorkRating = 'General' | 'Teen' | 'Mature' | 'Explicit' | 'Not Rated';
export interface WorkSymbols {
  rating: string;
  /** Classe original do AO3 (ex.: rating-mature). Decide o ícone exato. */
  ratingClass?: string;
  warnings: string[];
  warningClass?: string;
  categories: string[];
  categoryClass?: string;
  complete: string;
  completeClass?: string;
}
export interface WorkStats { words: number; chapters: string; chaptersPosted: number; chaptersTotal: number | null; kudos: number; hits: number; bookmarks: number; comments: number; }
export interface Work {
  id: string; title: string; author: string; authorUrl?: string;
  fandoms: string[]; rating: WorkRating; ratingClass?: string;
  warnings: string[]; relationships: string[]; characters: string[]; freeforms: string[];
  summary: string; symbols: WorkSymbols; language: string; updatedAt: string; publishedAt?: string;
  stats: WorkStats;
}
export interface WorkChapterEntry { index: number; id: string; title: string; publishedAt: string; }
export interface OfflineWork {
  id: string; title: string; author: string; nChapters: number;
  chapterIds: string[]; downloadedAt: string;
  /** Metadados congelados no download: a visualização offline não depende do cache. */
  rating?: WorkRating;
  symbols?: WorkSymbols;
  language?: string;
  chapterTitles?: Record<string, string>;
  /** Número de cada capítulo na obra (não a posição na lista baixada). */
  chapterNumbers?: Record<string, number>;
}
export interface WorkDetail extends Work {
  prefaceHtml: string; associations: string[];
  chapters: WorkChapterEntry[]; nChapters: number;
  /** Verdadeiro quando há vários capítulos mas o índice falhou: a UI oferece retry. */
  chaptersUnknown: boolean;
}
