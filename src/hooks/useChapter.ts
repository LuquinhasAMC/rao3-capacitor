import { useCallback, useEffect, useRef, useState } from 'react';
import { getChapter } from '../services/ao3';
import type { ChapterContent } from '../types/chapter';
import { useWorkStore } from '../store/useWorkStore';
import { notifyError } from '../lib/notify';
import { isCancelError } from '../services/cancel';

export function useChapter(workId: string, chapterId: string) {
  const [chapter, setChapter] = useState<ChapterContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown | null>(null);
  const updateProgress = useWorkStore((s) => s.updateReadingProgress);
  const ctrlRef = useRef<AbortController | null>(null);
  const aliveRef = useRef(true);

  const load = useCallback(() => {
    ctrlRef.current?.abort();
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    setLoading(true);
    setError(null);
    getChapter(chapterId, workId, { signal: ctrl.signal }).then(
      (c) => {
        if (aliveRef.current) setChapter(c);
      },
      (e: unknown) => {
        if (!aliveRef.current || isCancelError(e)) return;
        setError(e);
        notifyError(e);
      },
    ).finally(() => {
      if (aliveRef.current) setLoading(false);
    });
  }, [workId, chapterId]);

  /* eslint-disable react-hooks/set-state-in-effect -- busca de dados na montagem */
  useEffect(() => {
    aliveRef.current = true;
    load();
    return () => {
      aliveRef.current = false;
      ctrlRef.current?.abort();
    };
  }, [load]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const markAsRead = useCallback((percent: number, meta?: { workTitle?: string; chapterNumber?: number }) => {
    if (percent >= 1) updateProgress({ workId, lastChapterId: chapterId, lastReadAt: new Date().toISOString(), progressPercent: percent, ...meta });
  }, [workId, chapterId, updateProgress]);
  return { chapter, loading, error, reload: load, markAsRead };
}
