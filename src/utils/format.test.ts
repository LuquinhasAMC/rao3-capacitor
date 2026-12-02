import { describe, expect, it } from 'vitest';
import { formatCount, parseCount, truncate } from './format';
import { friendlyError } from './errors';
import { extractPlainText, hashParagraph, splitParagraphs } from './html';

describe('format', () => {
  it('parse/format count', () => {
    expect(parseCount('1.2k')).toBe(1200);
    expect(parseCount('10,000')).toBe(10000);
    expect(formatCount(1500)).toBe('1.5K');
  });
  it('truncate', () => {
    expect(truncate('abcdef', 4)).toMatch(/…$/);
    expect(truncate('ab', 10)).toBe('ab');
  });
});

describe('errors', () => {
  it('maps network failures', () => {
    expect(friendlyError(new Error('Network Error'))).toMatch(/internet/i);
    expect(friendlyError(new Error('Request failed with status code 525')))
      .toMatch(/temporary AO3 outage|temporary outage|indisponibilidade/i);
    expect(friendlyError(new Error('Request failed with status code 525')))
      .toBe(friendlyError(new Error('status code 418 (anti-robots)')));
  });
});

describe('html', () => {
  it('extracts text and paragraphs', () => {
    expect(extractPlainText('<p>a <b>b</b></p>')).toBe('a b');
    expect(splitParagraphs('<p>um</p><p>dois</p>')).toEqual(['um', 'dois']);
  });
  it('stable hash', () => {
    expect(hashParagraph('abc')).toBe(hashParagraph('abc'));
  });
});
