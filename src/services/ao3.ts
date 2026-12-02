// Scraper do HTML público do AO3 (sem API oficial). Rate limiting em network.ts.
import * as cheerio from 'cheerio/slim';
import type {} from 'cheerio';
import { ao3GetText, type RequestOpts } from './network';
import { cache } from './cache';
import { idbGet, idbSet } from './idb';
import { CATEGORY_CLASS_BY_VALUE, endpoints } from '../constants/ao3';
import type { Work, WorkDetail, WorkChapterEntry } from '../types/work';
import type { ChapterContent } from '../types/chapter';
import type { SearchFilters } from '../types/filters';
import { mapSortColumn } from '../types/filters';
import { sanitizeChapterHtml, extractPlainText } from '../utils/html';
import { parseCount } from '../utils/format';
import i18n from '../i18n';
import { Ao3Error } from './ao3Errors';
import {
  getTestChapter,
  getTestWorkDetail,
  isTestWorkId,
  isTestWorksCode,
  searchTestWorks,
} from './testWorks';

function ratingFromClass(cls: string | undefined): Work['rating'] {
  const c = (cls ?? '').toLowerCase();
  if (c.includes('explicit')) return 'Explicit';
  if (c.includes('mature')) return 'Mature';
  if (c.includes('teen')) return 'Teen';
  if (c.includes('general')) return 'General';
  return 'Not Rated';
}

function textList($: cheerio.CheerioAPI, root: ReturnType<cheerio.CheerioAPI>, sel: string): string[] {
  const out: string[] = [];
  root.find(sel).each((_, el) => { const t = $(el).text().trim(); if (t) out.push(t); });
  return out;
}

/** Rating na página de detalhes: lê o span (a classe do dd é genérica). */
function ratingFromDetail($: cheerio.CheerioAPI): Work['rating'] {
  const spanCls =
    $('dd.rating.tags span[class*="rating-"]').first().attr('class') ??
    $('dd.rating.tags .rating').first().attr('class');
  const fromClass = ratingFromClass(spanCls);
  if (fromClass !== 'Not Rated') return fromClass;
  const txt = $('dd.rating.tags').first().text().trim().toLowerCase();
  if (txt.includes('explicit')) return 'Explicit';
  if (txt.includes('mature')) return 'Mature';
  if (txt.includes('teen')) return 'Teen';
  if (txt.includes('general')) return 'General';
  return 'Not Rated';
}

/** Primeira classe que casa com o padrão (ex.: "rating-mature" de "rating-mature rating"). */
function classToken(cls: string, re: RegExp): string | undefined {
  return re.exec(cls)?.[0];
}

/** Símbolos na página de detalhes (lá não há ul.required-tags como nos blurbs). */
function symbolsFromDetail($: cheerio.CheerioAPI, stats: Work['stats']): Work['symbols'] {
  const ratingEl = $('dd.rating.tags').first().text().trim();
  const ratingCls = ($('dd.rating.tags span[class*="rating-"]').first().attr('class') ?? '').toLowerCase();
  const warnings = textList($, $('body'), 'dd.warning.tags li');
  const categories = textList($, $('body'), 'dd.category.tags a');
  const done =
    stats.chaptersTotal !== null && stats.chaptersPosted > 0 && stats.chaptersPosted === stats.chaptersTotal;
  // Na página de detalhes a classe do aviso não aparece: infere pelo texto.
  const warnText = warnings.join(' | ').toLowerCase();
  const warningClass = warnText.includes('not to use archive warnings')
    ? 'warning-choosenotto'
    : warnText.includes('no archive warnings apply')
      ? 'warning-no'
      : warnings.length > 0 ? 'warning-yes' : undefined;
  const categoryClass = categories.length > 1
    ? 'category-multi'
    : CATEGORY_CLASS_BY_VALUE[categories[0]?.trim().toLowerCase() ?? ''] ?? 'category-none';
  return {
    rating: ratingEl,
    ratingClass: classToken(ratingCls, /rating-[\w-]+/),
    warnings,
    warningClass,
    categories,
    categoryClass,
    complete: done ? 'Complete Work' : stats.chaptersPosted > 0 ? 'Work in Progress' : '',
    completeClass: done ? 'complete-yes' : stats.chaptersPosted > 0 ? 'complete-no' : undefined,
  };
}

/** Lê os quadradinhos do blurb (ul.required-tags). Como no AO3, cada slot
 * guarda a classe que decide o ícone; o título é só o rótulo (pode ser uma
 * lista, ex.: "F/M, M/M"). */
function parseSymbols($: cheerio.CheerioAPI, root: ReturnType<cheerio.CheerioAPI>): Work['symbols'] {
  const sym: Work['symbols'] = { rating: '', warnings: [], categories: [], complete: '' };
  root.find('ul.required-tags li span[title]').each((_, el) => {
    const $el = $(el);
    const title = ($el.attr('title') ?? '').trim();
    const cls = ($el.attr('class') ?? '').toLowerCase();
    if (!title) return;
    if (cls.includes('rating')) {
      sym.rating = title;
      sym.ratingClass = classToken(cls, /rating-[\w-]+/);
    } else if (cls.includes('warning')) {
      sym.warningClass = classToken(cls, /warning-[\w-]+/);
      title.split(',').forEach((part) => { const v = part.trim(); if (v) sym.warnings.push(v); });
    } else if (cls.includes('category')) {
      sym.categoryClass = classToken(cls, /category-[\w-]+/);
      title.split(',').forEach((part) => { const v = part.trim(); if (v) sym.categories.push(v); });
    } else if (cls.includes('iswip') || cls.includes('complete')) {
      sym.complete = title;
      sym.completeClass = classToken(cls, /complete-[\w-]+/);
    }
  });
  return sym;
}

function looksLikeAo3(html: string): boolean {
  const low = html.toLowerCase();
  // Marcadores de conteúdo real. Só a menção ao nome do site não basta: as
  // páginas de manutenção e de erro do Cloudflare também trazem o nome.
  return (
    low.includes('userstuff') ||
    low.includes('id="workskin"') ||
    low.includes('id="main"') ||
    low.includes('work blurb') ||
    low.includes('ol class="work') ||
    low.includes('chapter index')
  );
}

function assertPublicPage(html: string, url: string): void {
  const low = html.toLowerCase();
  if (
    low.includes('challenge-platform') || low.includes('cf-challenge') || low.includes('_cf_chl_opt') ||
    low.includes('challenges.cloudflare.com') || low.includes('attention required') ||
    low.includes('checking your browser') || low.includes('just a moment') ||
    low.includes('access denied') || low.includes('error 1020') || low.includes('ray id') ||
    low.includes('verify you are human') || low.includes('you have been blocked')
  ) {
    throw new Ao3Error('blocked', `anti-bot challenge at ${url}`);
  }
  if (looksLikeAo3(html)) return;
  if (
    low.includes('maintenance') ||
    low.includes('temporarily unavailable') ||
    low.includes('temporarily down') ||
    low.includes('service unavailable') ||
    low.includes('bad gateway') ||
    low.includes('gateway timeout') ||
    low.includes('error code: 5') ||
    low.includes('ssl handshake failed')
  ) {
    throw new Ao3Error('unavailable', `AO3 outage at ${url}`);
  }
  throw new Ao3Error('unavailable', `unexpected AO3 response at ${url}`);
}

function parseBlurbList($: cheerio.CheerioAPI, works: Work[], limit = 0): void {
  let count = 0;
  $('ol.works > li.work.blurb, li.work.blurb').each((_, li) => {
    if (limit > 0 && count >= limit) return false;
    const root = $(li);
    const titleEl = root.find('h4.heading a').first();
    const title = titleEl.text().trim();
    const href = titleEl.attr('href') ?? '';
    const id = href.split('/works/')[1]?.split('/')[0]?.split('?')[0] ?? '';
    if (!title || !id) return;
    const author = root.find('a[rel="author"]').first().text().trim() || i18n.t('work.anonymous');
    const stats: Work['stats'] = { words: 0, chapters: '', chaptersPosted: 0, chaptersTotal: null, kudos: 0, hits: 0, bookmarks: 0, comments: 0 };
    const dd = (label: string) => root.find(`dd.${label}`).first().text().trim();
    stats.words = parseCount(dd('words'));
    stats.chapters = dd('chapters');
    const m = stats.chapters.match(/(\d+)\s*\/\s*(\d+|\?)?/);
    if (m) { stats.chaptersPosted = parseInt(m[1] ?? '0', 10); stats.chaptersTotal = m[2] && m[2] !== '?' ? parseInt(m[2], 10) : null; }
    stats.kudos = parseCount(dd('kudos')); stats.hits = parseCount(dd('hits'));
    stats.bookmarks = parseCount(dd('bookmarks')); stats.comments = parseCount(dd('comments'));
    works.push({
      id, title, author,
      fandoms: textList($, root, 'h5.fandoms a'),
      rating: ratingFromClass(root.find('span.rating').first().attr('class') ?? root.find('.rating').first().attr('class')),
      ratingClass: root.find('span.rating').first().attr('class') ?? undefined,
      warnings: textList($, root, 'li.warnings li, li.warnings'),
      relationships: textList($, root, 'li.relationships a'),
      characters: textList($, root, 'li.characters a'),
      freeforms: textList($, root, 'li.freeforms a'),
      summary: root.find('blockquote.userstuff').first().text().trim(),
      symbols: parseSymbols($, root),
      language: dd('language') || 'English',
      updatedAt: root.find('p.datetime').first().text().trim(),
      stats,
    });
    count += 1;
  });
}

/** Monta a URL de busca no formato que o AO3 executa (commit=Search é obrigatório).
 * Nomes/valores verificados no formulário de busca avançada do AO3. */
function buildSearchUrl(query: string, filters: SearchFilters = {}, page = 1): string {
  const params = new URLSearchParams();
  params.set('utf8', '✓');
  if (query.trim()) params.set('work_search[query]', query.trim());
  const text = (v?: string) => v?.trim() || '';
  if (text(filters.fandom)) params.set('work_search[fandom_names]', text(filters.fandom));
  if (text(filters.title)) params.set('work_search[title]', text(filters.title));
  if (text(filters.creators)) params.set('work_search[creators]', text(filters.creators));
  if (text(filters.date)) params.set('work_search[revised_at]', text(filters.date));
  if (filters.complete === true) params.set('work_search[complete]', 'T');
  if (filters.complete === false) params.set('work_search[complete]', 'F');
  if (filters.crossover) params.set('work_search[crossover]', filters.crossover);
  if (filters.singleChapter) params.set('work_search[single_chapter]', '1');
  if (text(filters.wordCount)) params.set('work_search[word_count]', text(filters.wordCount));
  if (text(filters.language)) params.set('work_search[language_id]', text(filters.language));
  if (filters.ratingId) params.set('work_search[rating_ids]', String(filters.ratingId));
  for (const id of filters.warningIds ?? []) params.append('work_search[archive_warning_ids][]', String(id));
  for (const id of filters.categoryIds ?? []) params.append('work_search[category_ids][]', String(id));
  if (text(filters.characters)) params.set('work_search[character_names]', text(filters.characters));
  if (text(filters.relationships)) params.set('work_search[relationship_names]', text(filters.relationships));
  if (text(filters.additionalTags)) params.set('work_search[freeform_names]', text(filters.additionalTags));
  if (text(filters.excluded)) params.set('work_search[excluded_tag_names]', text(filters.excluded));
  if (text(filters.hits)) params.set('work_search[hits]', text(filters.hits));
  if (text(filters.kudos)) params.set('work_search[kudos_count]', text(filters.kudos));
  if (text(filters.comments)) params.set('work_search[comments_count]', text(filters.comments));
  if (text(filters.bookmarks)) params.set('work_search[bookmarks_count]', text(filters.bookmarks));
  params.set('work_search[sort_column]', mapSortColumn(filters.sortBy) ?? 'revised_at');
  params.set('work_search[sort_direction]', filters.sortDirection === 'asc' ? 'asc' : 'desc');
  if (page > 1) params.set('page', String(page));
  params.set('commit', 'Search');
  return `/works/search?${params.toString()}`;
}

export async function searchWorks(query: string, filters: SearchFilters = {}, page = 1, opts?: RequestOpts): Promise<Work[]> {
  // Código secreto das obras locais: nunca participa da busca normal.
  if (isTestWorksCode(query)) return searchTestWorks(page);
  const cacheKey = `${query}|${JSON.stringify(filters)}|${page}`;
  const cached = cache.getSearch(cacheKey) as Work[] | null;
  if (cached) return cached;
  const url = buildSearchUrl(query, filters, page);
  const html = await ao3GetText(url, opts);
  assertPublicPage(html, url);
  const $ = cheerio.load(html);
  const works: Work[] = [];
  parseBlurbList($, works);
  // Nunca congela resultado vazio (evita "sem obras" preso no cache por horas).
  if (works.length > 0) cache.setSearch(cacheKey, works);
  return works;
}

export async function getTopWorks(opts?: RequestOpts): Promise<Work[]> {
  const cached = cache.getSearch('top:kudos') as Work[] | null;
  if (cached) return cached;
  const url = `/works/search?utf8=%E2%9C%93&work_search%5Bsort_column%5D=kudos_count&commit=Search`;
  const html = await ao3GetText(url, opts);
  assertPublicPage(html, url);
  const $ = cheerio.load(html);
  const works: Work[] = [];
  parseBlurbList($, works, 10);
  if (works.length > 0) cache.setSearch('top:kudos', works);
  return works;
}

export async function getRecentWorks(opts?: RequestOpts): Promise<Work[]> {
  const cached = cache.getTrending() as Work[] | null;
  if (cached) return cached;
  const url = endpoints.recent();
  const html = await ao3GetText(url, opts);
  assertPublicPage(html, url);
  const $ = cheerio.load(html);
  const works: Work[] = [];
  parseBlurbList($, works, 20);
  if (works.length > 0) cache.setTrending(works);
  return works;
}

export async function getChapterIndex(workId: string, opts?: RequestOpts): Promise<WorkChapterEntry[]> {
  const html = await ao3GetText(endpoints.navigate(workId), opts);
  assertPublicPage(html, `works/${workId}/navigate`);
  const $ = cheerio.load(html);
  const chapters: WorkChapterEntry[] = [];
  $('ol.chapter.index li').each((i, li) => {
    const a = $(li).find('a').first();
    const cm = (a.attr('href') ?? '').match(/\/chapters\/(\d+)/);
    if (!cm?.[1]) return;
    chapters.push({
      index: i + 1, id: cm[1] as string,
      title: a.text().trim() || i18n.t('work.chapter_fallback', { n: i + 1 }),
      publishedAt: $(li).find('.datetime').first().text().trim(),
    });
  });
  return chapters;
}

export async function getWorkDetails(workId: string, opts?: RequestOpts): Promise<WorkDetail> {
  const testDetail = getTestWorkDetail(workId);
  if (testDetail) {
    cache.setWork(workId, testDetail);
    return testDetail;
  }
  const cached = cache.getWork(workId) as WorkDetail | null;
  if (cached) return cached;
  const html = await ao3GetText(endpoints.work(workId), opts);
  assertPublicPage(html, `works/${workId}`);
  const $ = cheerio.load(html);
  const title = $('h2.title.heading').first().text().trim()
    || $('h2.title').first().text().trim()
    || $('meta[property="og:title"]').first().attr('content')?.trim()
    || $('title').first().text().split(' - ')[0]?.trim()
    || '';
  const stats: Work['stats'] = { words: 0, chapters: '', chaptersPosted: 0, chaptersTotal: null, kudos: 0, hits: 0, bookmarks: 0, comments: 0 };
  stats.words = parseCount($('dd.words').first().text());
  stats.chapters = $('dd.chapters').first().text().trim();
  const m = stats.chapters.match(/(\d+)\s*\/\s*(\d+|\?)?/);
  if (m) { stats.chaptersPosted = parseInt(m[1] ?? '0', 10); stats.chaptersTotal = m[2] && m[2] !== '?' ? parseInt(m[2], 10) : null; }
  stats.kudos = parseCount($('dd.kudos').first().text());
  stats.hits = parseCount($('dd.hits').first().text());
  stats.bookmarks = parseCount($('dd.bookmarks').first().text());
  stats.comments = parseCount($('dd.comments').first().text());

  let chapters: WorkChapterEntry[] = [];
  let chaptersUnknown = false;
  if (stats.chaptersPosted > 1) {
    try { chapters = await getChapterIndex(workId, opts); } catch { chapters = []; }
    // Com vários capítulos e sem índice, não inventa entrada avulsa:
    // a tela mostra a aba com botão de tentar de novo.
    if (chapters.length === 0) chaptersUnknown = true;
  }
  if (chapters.length === 0 && !chaptersUnknown) {
    const sm = ($('div#chapters div.chapter').first().attr('id') ?? '').match(/chapter-(\d+)/);
    if (sm?.[1]) chapters.push({ index: 1, id: sm[1] as string, title: title || i18n.t('work.chapter_fallback', { n: 1 }), publishedAt: '' });
  }
  const detail: WorkDetail = {
    id: workId, title,
    author: $('a[rel="author"]').first().text().trim() || i18n.t('work.anonymous'),
    fandoms: textList($, $('body'), 'dd.fandom.tags a'),
    rating: ratingFromDetail($),
    warnings: textList($, $('body'), 'dd.warning.tags li'),
    relationships: textList($, $('body'), 'dd.relationship.tags a'),
    characters: textList($, $('body'), 'dd.character.tags a'),
    freeforms: textList($, $('body'), 'dd.freeform.tags a'),
    summary: $('div.summary blockquote.userstuff, blockquote.userstuff.summary').first().text().trim(),
    symbols: symbolsFromDetail($, stats),
    language: $('dd.language').first().text().trim() || 'English',
    updatedAt: $('.updated.datetime').first().text().trim() || $('.published.datetime').first().text().trim(),
    publishedAt: $('.published.datetime').first().text().trim(),
    stats,
    prefaceHtml: $('div.preface').first().html() ?? '',
    associations: textList($, $('body'), 'dl.association dd a'),
    chapters,
    nChapters: chapters.length || stats.chaptersPosted || 1,
    chaptersUnknown,
  };
  if (!detail.title) {
    throw new Ao3Error('unavailable', 'missing work title');
  }
  cache.setWork(workId, detail);
  // Guarda a página da obra: em one-shots o texto já vem nela e o capítulo
  // abre sem segunda requisição.
  void idbSet('chapters', `workhtml:${workId}`, html).catch(() => undefined);
  return detail;
}

/** Texto de one-shot: a página da obra já contém o componente do capítulo. */
async function getSingleChapterHtml(workId: string): Promise<string | null> {
  const detail = cache.getWork(workId) as WorkDetail | null;
  if (!detail || (detail.nChapters ?? 1) > 1) return null;
  const key = `workhtml:${workId}`;
  let html = await idbGet('chapters', key);
  if (!html) {
    html = await ao3GetText(`/works/${workId}?view_adult=true`);
    assertPublicPage(html, `works/${workId}`);
    void idbSet('chapters', key, html).catch(() => undefined);
  }
  return html;
}

export async function getChapter(chapterId: string, workId: string, opts?: RequestOpts): Promise<ChapterContent> {
  const testChapter = getTestChapter(workId, chapterId);
  if (testChapter) {
    // Guarda a versão bruta para o download offline contar o capítulo salvo.
    await cache.setChapter(
      `${workId}:${chapterId}`,
      `<div id="chapters"><div class="userstuff">${testChapter.html}</div></div>`,
    ).catch(() => undefined);
    return testChapter;
  }
  const cachedHtml = await cache.getChapter(`${workId}:${chapterId}`);
  // One-shot conhecido: reaproveita a página da obra (sem 2ª requisição).
  const singleHtml = cachedHtml ? null : await getSingleChapterHtml(workId).catch(() => null);
  const html = cachedHtml ?? singleHtml ?? await ao3GetText(endpoints.chapter(workId, chapterId), opts);
  assertPublicPage(html, `works/${workId}/chapters/${chapterId}`);
  const $ = cheerio.load(html);
  const rawUserstuff = $('div#chapters div.userstuff').first().html() ?? $('div.userstuff').first().html() ?? '';
  const clean = sanitizeChapterHtml(rawUserstuff);
  if (extractPlainText(clean).length < 20) {
    throw new Ao3Error('unavailable', 'empty chapter');
  }
  if (!cachedHtml) void cache.setChapter(`${workId}:${chapterId}`, html).catch(() => undefined);
  const title = $('div.chapter.preface h3.title').first().text().trim().replace(/^\s*Chapter\s+\d+\s*:?\s*/i, '')
    || $('title').first().text().split(' - ')[1]?.trim()
    || i18n.t('work.chapter_fallback', { n: chapterId });
  const prevHref = $('li.chapter.previous a, a.previous[href*="/chapters/"]').first().attr('href') ?? null;
  const nextHref = $('li.chapter.next a, a.next[href*="/chapters/"]').first().attr('href') ?? null;
  const pick = (h: string | null) => h?.match(/\/chapters\/(\d+)/)?.[1] ?? null;
  return {
    id: chapterId, workId, number: NaN, title, html: clean,
    prevChapterId: pick(prevHref), nextChapterId: pick(nextHref),
    wordCount: extractPlainText(clean).split(/\s+/).filter(Boolean).length,
  };
}

/** Baixa o capítulo seguinte em segundo plano (leitura contínua sem espera). */
export async function prefetchChapter(workId: string, chapterId: string, opts?: RequestOpts): Promise<void> {
  const key = `${workId}:${chapterId}`;
  try {
    if (await cache.getChapter(key)) return;
    if (isTestWorkId(workId)) {
      await getChapter(chapterId, workId, opts);
      return;
    }
    const html = await ao3GetText(endpoints.chapter(workId, chapterId), opts);
    assertPublicPage(html, `works/${workId}/chapters/${chapterId}`);
    await cache.setChapter(key, html);
  } catch { /* silencioso: é só pré-carga */ }
}
