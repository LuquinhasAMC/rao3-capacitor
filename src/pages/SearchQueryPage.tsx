import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowRight, BookmarkPlus, Ellipsis, Pencil, Search, FileSearch, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu';
import { CollapsingPage } from '../components/CollapsingPage';
import { SettingsSection } from '../components/SettingsSection';
import { useExploreStore } from '../store/useExploreStore';
import { usePinnedRow } from '../hooks/usePinnedRow';

/** Pesquisa por texto: topBar com título grande + ação de pesquisa avançada. */
export function SearchQueryPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const query = useExploreStore((s) => s.query);
  const setQuery = useExploreStore((s) => s.setQuery);
  const submitQuery = useExploreStore((s) => s.submitQuery);
  const submitAdvanced = useExploreStore((s) => s.submitAdvanced);
  const searchHistory = useExploreStore((s) => s.searchHistory);
  const removeHistoryAt = useExploreStore((s) => s.removeHistoryAt);
  const clearHistory = useExploreStore((s) => s.clearHistory);
  const searchPresets = useExploreStore((s) => s.searchPresets);
  const removePresetAt = useExploreStore((s) => s.removePresetAt);
  const renamePreset = useExploreStore((s) => s.renamePreset);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [showAllPresets, setShowAllPresets] = useState(false);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameName, setRenameName] = useState('');
  const saveRename = () => {
    const name = renameName.trim();
    if (!renameId || !name) return;
    renamePreset(renameId, name);
    setRenameId(null);
  };
  const LIST_LIMIT = 5;
  const historyItems = showAllHistory ? searchHistory : searchHistory.slice(0, LIST_LIMIT);
  const presetItems = showAllPresets ? searchPresets : searchPresets.slice(0, LIST_LIMIT);
  // A barra de pesquisa usa o mesmo esquema das abas da pesquisa avançada:
  // gruda abaixo da topBar e, quando presa, a linha divisória passa a ficar
  // abaixo dela (o `before` cobre a linha da topBar, o `after` desenha a nova).
  const barRowRef = usePinnedRow<HTMLFormElement>();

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
        ref={barRowRef}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="sticky top-[calc(env(safe-area-inset-top)+3rem)] z-40 bg-background pb-2 pt-1 before:pointer-events-none before:absolute before:left-1/2 before:top-0 before:h-1 before:w-screen before:-translate-x-1/2 before:bg-background after:pointer-events-none after:absolute after:bottom-0 after:left-1/2 after:h-px after:w-screen after:-translate-x-1/2 after:bg-border after:opacity-0 after:transition-opacity after:duration-200 data-[pinned=true]:after:opacity-100"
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
            historyItems.map((h) => (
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
              {t('search.empty_history')}
            </div>
          )}
          {searchHistory.length > LIST_LIMIT && (
            <Button
              variant="ghost"
              onClick={() => setShowAllHistory((v) => !v)}
              className="h-10 w-full rounded-none text-sm font-bold text-muted-foreground"
            >
              {showAllHistory ? t('search.show_less') : t('search.show_more')}
            </Button>
          )}
        </SettingsSection>
      </div>

      <div className="mt-2">
        <SettingsSection title={t('search.presets')}>
          {searchPresets.length > 0 ? (
            presetItems.map((p) => (
              // Mesma linha-botão do histórico: o X fica sobreposto na ponta.
              <div key={p.id} className="relative">
                <Button
                  variant="ghost"
                  onClick={() => {
                    submitAdvanced(p.anyField, p.filters);
                    navigate('/search/results');
                  }}
                  className="h-auto w-full justify-start gap-2 rounded-none px-0 py-3 text-left font-bold"
                >
                  <BookmarkPlus size={18} className="shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate pr-9 text-[15px]">{p.name}</span>
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute top-1/2 right-0 h-8 w-8 -translate-y-1/2 text-muted-foreground"
                      aria-label={t('search.more_actions')}
                    >
                      <Ellipsis size={16} />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-52">
                    <DropdownMenuItem
                      onSelect={() => {
                        setRenameName(p.name);
                        setRenameId(p.id);
                      }}
                    >
                      <Pencil size={16} /> {t('search.preset_edit_name')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => navigate(`/search/filters?preset=${p.id}`)}>
                      <SlidersHorizontal size={16} /> {t('search.preset_edit')}
                    </DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" onSelect={() => removePresetAt(p.id)}>
                      <Trash2 size={16} /> {t('common.remove')}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ))
          ) : (
            <div className="flex items-center gap-2.5 py-4 text-sm text-muted-foreground">
              <BookmarkPlus size={16} className="shrink-0" />
              {t('search.empty_presets')}
            </div>
          )}
          {searchPresets.length > LIST_LIMIT && (
            <Button
              variant="ghost"
              onClick={() => setShowAllPresets((v) => !v)}
              className="h-10 w-full rounded-none text-sm font-bold text-muted-foreground"
            >
              {showAllPresets ? t('search.show_less') : t('search.show_more')}
            </Button>
          )}
        </SettingsSection>
      </div>

      <Dialog open={renameId !== null} onOpenChange={(o) => { if (!o) setRenameId(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-base font-bold">{t('search.preset_edit_name')}</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              saveRename();
            }}
          >
            <Input
              value={renameName}
              onChange={(e) => setRenameName(e.target.value)}
              autoFocus
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRenameId(null)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={!renameName.trim()}>
                {t('search.preset_save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </CollapsingPage>
  );
}
