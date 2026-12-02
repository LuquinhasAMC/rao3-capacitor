import { useCallback, useEffect, useRef, useState } from 'react';
import { searchWorks } from '../services/ao3';
import type { Work } from '../types/work';
import type { SearchFilters } from '../types/filters';
import { hasActiveFilters } from '../types/filters';
import { notifyError } from '../lib/notify';
import { isCancelError } from '../services/cancel';

/** Busca explícita (sem debounce): o chamador passa a consulta já submetida. */
export function useWorkSearch(query: string, filters: SearchFilters) {
  const [results, setResults] = useState<Work[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const ctrlRef = useRef<AbortController | null>(null);
  const aliveRef = useRef(true);

  const run = useCallback(async (q: string, f: SearchFilters, p: number, append: boolean) => {
    if (!q.trim() && !hasActiveFilters(f)) { setResults([]); setLoading(false); return; }
    ctrlRef.current?.abort();
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    setLoading(true); setError(null);
    try {
      const data = await searchWorks(q, f, p, { signal: ctrl.signal });
      if (!aliveRef.current) return;
      setResults((prev) => (append ? [...prev, ...data] : data));
      setHasMore(data.length > 0);
    } catch (e: unknown) {
      if (!aliveRef.current || isCancelError(e)) return;
      setError(e);
      notifyError(e);
    } finally {
      if (aliveRef.current) setLoading(false);
    }
  }, []);

  /* eslint-disable react-hooks/set-state-in-effect -- busca de dados na montagem */
  useEffect(() => {
    aliveRef.current = true;
    setPage(1);
    void run(query, filters, 1, false);
    return () => {
      aliveRef.current = false;
      ctrlRef.current?.abort();
    };
  }, [query, filters, run]);
  /* eslint-enable react-hooks/set-state-in-effect */
  const loadMore = useCallback(() => {
    if (!loading && hasMore) { const n = page + 1; setPage(n); void run(query, filters, n, true); }
  }, [loading, hasMore, page, query, filters, run]);
  return { results, loading, error, hasMore, loadMore, reload: () => run(query, filters, 1, false) };
}
