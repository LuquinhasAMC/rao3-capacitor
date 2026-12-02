import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';
import { WorkCard } from '../components/WorkCard';
import { EmptyState, ErrorState, Loading } from '../components/States';
import { CollapsingPage } from '../components/CollapsingPage';
import { useWorkSearch } from '../hooks/useWorkSearch';
import { hasActiveFilters } from '../types/filters';
import { useExploreStore } from '../store/useExploreStore';
import { useScreenScrollRef } from '../navigation/screen-scroll';

/** Resultados: título de até 2 linhas (a busca) com ações de editar/filtrar. */
export function SearchResultsPage() {
  const { t } = useTranslation();
  const submittedQuery = useExploreStore((s) => s.submittedQuery);
  const filters = useExploreStore((s) => s.filters);
  const { results, loading, error, loadMore, reload } = useWorkSearch(submittedQuery, filters);
  const idle = submittedQuery.trim().length === 0 && !hasActiveFilters(filters);
  const sentinel = useRef<HTMLDivElement>(null);
  const scrollRef = useScreenScrollRef();

  useEffect(() => {
    scrollRef?.current?.scrollTo({ top: 0 });
  }, [filters, submittedQuery, scrollRef]);

  useEffect(() => {
    if (idle) return;
    const el = sentinel.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (es) => { if (es[0]?.isIntersecting) loadMore(); },
      { root: scrollRef?.current ?? null, rootMargin: '400px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [idle, loadMore, results.length, scrollRef]);

  return (
    <CollapsingPage title={submittedQuery.trim() || t('search.results')}>
      {idle ? (
        <EmptyState icon={<Search size={40} />} message={t('search.no_query')} />
      )
        : error ? <ErrorState error={error} onRetry={reload} retryLabel={t('search.retry')} />
        : (
          <>
            <div className="space-y-2.5">{results.map((w) => <WorkCard key={w.id} work={w} />)}</div>
            <div ref={sentinel} />
            {loading && <Loading />}
            {!loading && results.length === 0 && <EmptyState icon={<Search size={40} />} message={t('search.empty')} />}
          </>
        )}
    </CollapsingPage>
  );
}
