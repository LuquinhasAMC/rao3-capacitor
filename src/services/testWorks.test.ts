import { describe, expect, it } from 'vitest';
import {
  TEST_WORKS_CODE,
  getTestChapter,
  getTestWorkDetail,
  isTestWorkId,
  isTestWorksCode,
  searchTestWorks,
} from './testWorks';

describe('test works', () => {
  it('only activates on the exact secret code', () => {
    expect(isTestWorksCode(TEST_WORKS_CODE)).toBe(true);
    expect(isTestWorksCode(`  ${TEST_WORKS_CODE}  `)).toBe(true);
    expect(isTestWorksCode('test-works')).toBe(false);
    expect(isTestWorksCode('!<test-works>')).toBe(false);
    expect(isTestWorksCode('!<test-works>! extra')).toBe(false);
    expect(isTestWorksCode('lantern')).toBe(false);
  });

  it('returns five varied works on the first page only', () => {
    const works = searchTestWorks(1);
    expect(works).toHaveLength(5);
    expect(searchTestWorks(2)).toEqual([]);
    expect(new Set(works.map((w) => w.rating))).toEqual(
      new Set(['General', 'Teen', 'Mature', 'Explicit', 'Not Rated']),
    );
    expect(works.some((w) => w.stats.chaptersTotal !== w.stats.chaptersPosted)).toBe(true);
    expect(works.some((w) => w.stats.chaptersTotal === w.stats.chaptersPosted)).toBe(true);
    for (const work of works) {
      expect(work.language).toBe('English');
      expect(work.fandoms).toEqual(['Original Work']);
      expect(work.symbols.rating.length).toBeGreaterThan(0);
      expect(work.stats.words).toBeGreaterThan(0);
    }
  });

  it('serves details and chapters with navigation between chapters', () => {
    expect(isTestWorkId('tw-salt')).toBe(true);
    expect(isTestWorkId('tw-missing')).toBe(false);

    const detail = getTestWorkDetail('tw-salt');
    expect(detail?.nChapters).toBe(4);
    expect(detail?.chapters[0]?.id).toBe('tw-salt-c1');

    const first = getTestChapter('tw-salt', 'tw-salt-c1');
    expect(first?.number).toBe(1);
    expect(first?.prevChapterId).toBeNull();
    expect(first?.nextChapterId).toBe('tw-salt-c2');
    expect(first?.html).toContain('<p>');

    const last = getTestChapter('tw-salt', 'tw-salt-c4');
    expect(last?.prevChapterId).toBe('tw-salt-c3');
    expect(last?.nextChapterId).toBeNull();
  });
});
