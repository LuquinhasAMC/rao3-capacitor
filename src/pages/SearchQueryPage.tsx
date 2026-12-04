import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Search, FileSearch, Trash2, X } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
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
      {/* O campo é o `Input` do shadcn: os ícones e as ações ficam por cima
          dele, sem moldura própria em volta. */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="relative"
      >
        <Search
          size={18}
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('search.placeholder')}
          enterKeyHint="search"
          className="h-11 pl-9 pr-[4.75rem] text-[15px]"
        />
        <div className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center gap-0.5">
          {!!query && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setQuery('')}
              className="h-8 w-8"
              aria-label={t('common.clear')}
            >
              <X size={16} />
            </Button>
          )}
          <Button
            type="submit"
            size="icon"
            className="h-8 w-8 rounded-full"
            disabled={!query.trim()}
            aria-label={t('search.search_action')}
          >
            <ArrowRight size={18} />
          </Button>
        </div>
      </form>

      <Button
        variant="ghost"
        onClick={() => navigate('/search/filters')}
        className="mt-2 h-10 w-full justify-start gap-2 rounded-2xl px-3 text-sm font-bold"
      >
        <FileSearch size={18} /> {t('search.advanced_title')}
        <ArrowRight size={18} className="ml-auto shrink-0 text-muted-foreground" />
      </Button>

      <div className="mt-2">
        {/* O histórico é sempre uma sessão de card — inclusive vazio, em vez
            de um estado vazio ocupando a tela. */}
        <SettingsSection
          title={t('search.history')}
          action={
            searchHistory.length > 0 ? (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => clearHistory()}
                className="size-7 text-muted-foreground"
                aria-label={t('search.clear_history')}
              >
                <Trash2 size={16} />
              </Button>
            ) : undefined
          }
        >
          {searchHistory.length > 0 ? (
            searchHistory.map((h) => (
              // A linha é um botão só (mesmo desenho dos links da tela Sobre);
              // o X fica sobreposto na ponta direita, dentro da linha.
              <div key={h} className="relative">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setQuery(h);
                    submitQuery();
                    navigate('/search/results');
                  }}
                  className="h-auto w-full justify-start gap-2 rounded-none px-0 py-3 text-left font-bold"
                >
                  <Search size={18} className="shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate pr-9 text-[15px]">{h}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => removeHistoryAt(h)}
                  className="absolute top-1/2 right-0 h-8 w-8 -translate-y-1/2 text-muted-foreground"
                  aria-label={t('common.remove')}
                >
                  <X size={16} />
                </Button>
              </div>
            ))
          ) : (
            <div className="flex items-center gap-2.5 py-4 text-sm text-muted-foreground">
              <Search size={16} className="shrink-0" />
              {t('search.type_to_search')}
            </div>
          )}
        </SettingsSection>
      </div>
    </CollapsingPage>
  );
}
