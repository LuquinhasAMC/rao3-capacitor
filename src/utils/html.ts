// Parsing (cheerio) + sanitização de render (DOMPurify).
import * as cheerio from 'cheerio/slim';
import DOMPurify from 'dompurify';

const ALLOWED = new Set(['p','em','strong','b','i','a','br','hr','blockquote','ul','ol','li','h1','h2','h3','h4','pre','code','img','div','span']);

export function sanitizeChapterHtml(rawHtml: string): string {
  const $ = cheerio.load(rawHtml, { xmlMode: false });
  // Nada que puxe sub-recurso ou mude a base do documento pode sobreviver:
  // senão o browser tenta buscar /javascripts, /images etc. do AO3 no nosso
  // domínio (404s) e dispara preloads inúteis.
  $('script, iframe, object, embed, form, style, link, meta, base, title, noscript, template, slot').remove();
  $('*').each((_, el) => {
    const tag = ((el as unknown as { tagName?: string }).tagName ?? '').toLowerCase();
    if (tag && !ALLOWED.has(tag)) { $(el).replaceWith($(el).html() ?? ''); return; }
    const attribs = ((el as unknown as { attribs?: Record<string, string> }).attribs ?? {});
    Object.keys(attribs).forEach((k) => { if (k.toLowerCase().startsWith('on')) $(el).removeAttr(k); });
  });
  return $.html();
}

export function extractPlainText(html: string): string {
  return cheerio.load(html).text().replace(/\s+/g, ' ').trim();
}

export function splitParagraphs(html: string): string[] {
  const $ = cheerio.load(html);
  const out: string[] = [];
  $('p').each((_, p) => { const t = $(p).text().trim(); if (t) out.push(t); });
  return out.length > 0 ? out : [extractPlainText(html)];
}

/** Blocos ricos na ordem (p, títulos, itens, citações), sem duplicar
 * aninhados: segmentos de texto com negrito/itálico/links preservados,
 * e blocos de mídia (imagens) com o HTML original. O .text() do cheerio
 * já decodifica entidades (&amp; etc). */
export interface RichSegment {
  text: string;
  wrap: 'em' | 'strong' | null;
  href: string | null;
}
export interface RichBlock {
  tag: string;
  /** Bloco de mídia (ex.: imagem): renderiza o HTML original, sem traduzir. */
  mediaHtml: string | null;
  segments: RichSegment[];
}

interface CheerioNode {
  type?: string;
  tagName?: string;
  data?: string;
  attribs?: Record<string, string>;
  children?: CheerioNode[];
}

const RICH_SEL = 'p, h1, h2, h3, h4, h5, h6, li, blockquote, pre';

export function extractRichBlocks(html: string): RichBlock[] {
  const $ = cheerio.load(html);
  const out: RichBlock[] = [];
  $(RICH_SEL).each((_, el) => {
    const $el = $(el);
    if ($el.parents(RICH_SEL).length > 0) return;
    const tag = ((el as unknown as CheerioNode).tagName ?? 'p').toLowerCase();
    if ($el.find('img').length > 0) {
      out.push({ tag, mediaHtml: $.html($el) ?? '', segments: [] });
      return;
    }
    const segments: RichSegment[] = [];
    const walk = (node: CheerioNode, wrap: 'em' | 'strong' | null, href: string | null): void => {
      if (!node) return;
      if (node.type === 'text') {
        if (node.data) segments.push({ text: node.data, wrap, href });
        return;
      }
      if (node.type !== 'tag') return;
      const tn = (node.tagName ?? '').toLowerCase();
      if (tn === 'br') {
        segments.push({ text: '\n', wrap: null, href: null });
        return;
      }
      if (tn === 'img') return;
      const w2 = tn === 'em' || tn === 'i' ? 'em' : tn === 'strong' || tn === 'b' ? 'strong' : wrap;
      const h2 = tn === 'a' ? (node.attribs?.href ?? href) : href;
      for (const c of node.children ?? []) walk(c, w2, h2);
    };
    walk(el as unknown as CheerioNode, null, null);
    if (segments.some((s) => s.text.trim())) out.push({ tag, mediaHtml: null, segments });
  });
  return out;
}

export function hashParagraph(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return `p${(h >>> 0).toString(36)}`;
}

/** HTML final para renderizar (segunda camada de proteção no DOM). */
export function renderSafeHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    ADD_ATTR: ['target', 'rel'],
    FORBID_TAGS: ['link', 'meta', 'base', 'style', 'script', 'iframe', 'form', 'object', 'embed'],
  });
}
