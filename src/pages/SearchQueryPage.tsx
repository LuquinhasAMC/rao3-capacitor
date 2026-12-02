import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Search, FileSearch, X } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { EmptyState } from '../components/States';
import { CollapsingPage } from '../components/CollapsingPage';
import { SettingsSection } from '../components/SettingsSection';
import { useExploreStore } from '../store/useExploreStore';

/** Pesquisa por texto: topBar com título grande + ação de pesquisa avançada. */
export function SearchQueryPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const query = useExploreStore((s) => s.query);
  const setQuery = useExploreStore((s) => s.setQuery);
  const submitQuery = useExploreStore((s) => s.submitQuery);
  const searchHistory = useExploreStore((s) => s.searchHistory);
  const removeHistoryAt = useExploreStore((s) => s.removeHistoryAt);
  const clearHistory = useExploreStore((s) => s.clearHistory);

  const submit = () => {
    if (!query.trim()) return;
    submitQuery();
    navigate('/search/results');
  };

  return (
    <CollapsingPage title={t('search.query_title')}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex items-center gap-1 rounded-2xl border bg-card p-1.5 focus-within:border-foreground"
      >
        <Search size={20} className="ml-1.5 shrink-0 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('search.placeholder')}
          enterKeyHint="search"
          className="h-10 rounded-none border-0 bg-transparent px-2 shadow-none focus-visible:ring-0"
        />
        {!!query && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setQuery('')}
            className="h-8 w-8 shrink-0"
            aria-label={t('common.clear')}
          >
            <X size={16} />
          </Button>
        )}
        <Button
          type="submit"
          size="icon"
          className="h-9 w-9 shrink-0 rounded-full"
          disabled={!query.trim()}
          aria-label={t('search.search_action')}
        >
          <ArrowRight size={18} />
        </Button>
      </form>

      <Button
        variant="ghost"
        onClick={() => navigate('/search/filters')}
        className="mt-2 h-10 w-full justify-start gap-2 rounded-2xl px-3 text-sm font-bold"
      >
        <FileSearch size={18} /> {t('search.advanced_title')}
        <ArrowRight size={18} className="ml-auto shrink-0 text-muted-foreground" />
      </Button>

      <div className="mt-4">
        {searchHistory.length > 0 ? (
          <SettingsSection
            title={t('search.history')}
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => clearHistory()}
                className="h-auto p-0 text-xs font-bold text-muted-foreground"
              >
                {t('search.clear_history')}
              </Button>
            }
          >
            {searchHistory.map((h) => (
              <div key={h} className="flex items-center gap-1 py-1">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setQuery(h);
                    submitQuery();
                    navigate('/search/results');
                  }}
                  className="h-auto min-w-0 flex-1 justify-start gap-2.5 whitespace-normal px-0 py-2 text-left font-normal"
                >
                  <Search size={16} className="shrink-0 text-muted-foreground" />
                  <span className="truncate text-[15px]">{h}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => removeHistoryAt(h)}
                  className="h-8 w-8 shrink-0 text-muted-foreground"
                  aria-label={t('common.remove')}
                >
                  <X size={16} />
                </Button>
              </div>
            ))}
          </SettingsSection>
        ) : (
          <EmptyState icon={<Search size={40} />} message={t('search.type_to_search')} />
        )}
      </div>
    </CollapsingPage>
  );
}
