import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usePinnedRow } from '../hooks/usePinnedRow';
import { useNavigate, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { BarChart3, BookmarkCheck, BookmarkPlus, Check, CircleSlash, FileText, RotateCcw, Search, Tags, ArrowUpDown } from 'lucide-react';
import { toast } from 'sonner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Checkbox } from '../components/ui/checkbox';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Button } from '../components/ui/button';
import { Label } from '../components/ui/label';
import { RadioGroup, RadioGroupItem } from '../components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { CollapsingPage } from '../components/CollapsingPage';
import { SettingsSection } from '../components/SettingsSection';
import {
  DEFAULT_FILTERS,
  LANGUAGE_OPTIONS,
  RATING_LABELS,
  SORT_OPTIONS,
  WARNING_LABELS,
  CATEGORY_LABELS,
  type SearchFilters,
} from '../types/filters';
import { useExploreStore } from '../store/useExploreStore';
import { useBottomBarActionStore } from '../store/useBottomBarActionStore';
import { cn } from '../lib/utils';

const RATING_IDS = [9, 10, 11, 12, 13];
const WARNING_IDS = [16, 14, 17, 18, 19, 20];
const CATEGORY_IDS = [116, 22, 21, 23, 2246, 24];
const LANG_ANY = 'any';

function toggleList(list: number[] | undefined, v: number): number[] {
  const cur = list ?? [];
  return cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function RadioRow({ value, id, label }: { value: string; id: string; label: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <RadioGroupItem value={value} id={id} />
      <Label htmlFor={id} className="font-normal">{label}</Label>
    </div>
  );
}

function CheckRow({ id, checked, onChange, label }: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      <Label htmlFor={id} className="font-normal">{label}</Label>
    </div>
  );
}

const text = (v: string) => (v.trim() ? v : undefined);

/** Tira os espaços vazios dos campos de texto antes de comparar ou salvar. */
function cleanFilters(draft: SearchFilters): SearchFilters {
  return {
    ...draft,
    fandom: text(draft.fandom ?? ''),
    title: text(draft.title ?? ''),
    creators: text(draft.creators ?? ''),
    date: text(draft.date ?? ''),
    wordCount: text(draft.wordCount ?? ''),
    characters: text(draft.characters ?? ''),
    relationships: text(draft.relationships ?? ''),
    additionalTags: text(draft.additionalTags ?? ''),
    excluded: text(draft.excluded ?? ''),
    hits: text(draft.hits ?? ''),
    kudos: text(draft.kudos ?? ''),
    comments: text(draft.comments ?? ''),
    bookmarks: text(draft.bookmarks ?? ''),
  };
}

/** Compara dois filtros ignorando a ordem das listas e chaves vazias. */
function sameFilters(a: SearchFilters, b: SearchFilters): boolean {
  const norm = (v: unknown) => {
    if (Array.isArray(v)) return [...v].sort();
    return v === undefined || v === null || v === '' ? null : v;
  };
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if (JSON.stringify(norm((a as Record<string, unknown>)[k])) !== JSON.stringify(norm((b as Record<string, unknown>)[k]))) {
      return false;
    }
  }
  return true;
}

/** Pesquisa avançada: sessões divididas em abas, cada uma com cards de sessão
 *  no mesmo estilo dos Ajustes. As ações ficam na barra flutuante ao lado da
 *  bottomBar (Limpar / Aplicar). */
export function SearchFiltersPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const stored = useExploreStore((s) => s.filters);
  const setFilters = useExploreStore((s) => s.setFilters);
  const submitAdvanced = useExploreStore((s) => s.submitAdvanced);
  const savePreset = useExploreStore((s) => s.savePreset);
  const updatePreset = useExploreStore((s) => s.updatePreset);
  const searchPresets = useExploreStore((s) => s.searchPresets);
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('preset');
  const editPreset = editId ? searchPresets.find((p) => p.id === editId) : undefined;
  const editing = !!editPreset;
  const setActions = useBottomBarActionStore((s) => s.setActions);
  const clearActions = useBottomBarActionStore((s) => s.clearActions);
  const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';

  const [tab, setTab] = useState('info');
  const [anyField, setAnyField] = useState(() => editPreset?.anyField ?? '');
  const [draft, setDraft] = useState<SearchFilters>(() => ({ ...(editPreset?.filters ?? stored) }));
  const [langOpen, setLangOpen] = useState(false);
  const [presetOpen, setPresetOpen] = useState(false);
  const [loadOpen, setLoadOpen] = useState(false);
  const [presetTitle, setPresetTitle] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const set = (patch: Partial<SearchFilters>) => setDraft((d) => ({ ...d, ...patch }));
  const currentLang = draft.language || LANG_ANY;
  const langLabel =
    currentLang === LANG_ANY
      ? t('search.all')
      : LANGUAGE_OPTIONS.find((o) => o.value === currentLang)?.label ?? currentLang;

  const apply = () => {
    const clean = cleanFilters(draft);
    setFilters(clean);
    submitAdvanced(anyField, clean);
    navigate('/search/results');
  };

  // Modo edição: grava as mudanças no presset (com confirmação se algo mudou).
  const finishEdit = () => navigate('/search/q');
  const conclude = () => {
    if (!editPreset) return;
    const changed =
      editPreset.anyField !== anyField ||
      !sameFilters(cleanFilters(editPreset.filters), cleanFilters(draft));
    if (!changed) {
      finishEdit();
      return;
    }
    setConfirmOpen(true);
  };
  const confirmEdit = () => {
    if (!editPreset) return;
    updatePreset(editPreset.id, anyField, cleanFilters(draft));
    setConfirmOpen(false);
    toast.success(t('search.preset_updated'));
    finishEdit();
  };

  // Limpar só esvazia o formulário; a busca só muda quando Aplicar for tocado.
  const clear = () => {
    setDraft({ ...DEFAULT_FILTERS });
    setAnyField('');
  };

  // Nome curto tirado dos campos preenchidos (ou o título da tela).
  const presetName = () => {
    const candidates = [
      anyField,
      draft.title,
      draft.fandom,
      draft.characters,
      draft.relationships,
      draft.additionalTags,
      draft.excluded,
    ];
    for (const c of candidates) {
      const v = c?.trim();
      if (v) return v.split(',')[0]!.trim().slice(0, 60);
    }
    return t('search.advanced_title');
  };

  // Abre o modal para dar nome à pesquisa predefinida com os campos atuais.
  const createPreset = () => {
    setPresetTitle(presetName());
    setPresetOpen(true);
  };
  const confirmPreset = () => {
    const name = presetTitle.trim() || presetName();
    savePreset(name, anyField, { ...draft });
    setPresetOpen(false);
    toast.success(t('search.preset_saved'));
  };

  // Aplica os campos de um presset salvo no formulário atual.
  const loadPreset = (id: string) => {
    const p = searchPresets.find((x) => x.id === id);
    if (!p) return;
    setAnyField(p.anyField);
    setDraft({ ...p.filters });
    setLoadOpen(false);
  };

  // Closures sempre atuais: a barra registra os botões uma vez só.
  const applyRef = useRef<() => void>(() => undefined);
  const clearRef = useRef<() => void>(() => undefined);
  const presetRef = useRef<() => void>(() => undefined);
  const concludeRef = useRef<() => void>(() => undefined);
  const loadRef = useRef<() => void>(() => undefined);
  useEffect(() => {
    applyRef.current = apply;
    clearRef.current = clear;
    presetRef.current = createPreset;
    concludeRef.current = conclude;
    loadRef.current = () => setLoadOpen(true);
  });

  // useLayoutEffect: as ações já existem no primeiro quadro da tela, junto
  // com a bottomBar, em vez de aparecerem com atraso depois do efeito.
  useLayoutEffect(() => {
    const path = '/search/filters';
    const clearAction = {
      id: 'clear',
      path,
      label: t('search.clear_filters'),
      shortLabel: t('search.clear_filters'),
      icon: <RotateCcw size={18} />,
      onPress: () => clearRef.current(),
    };
    const list = editing
      ? [
          {
            id: 'conclude',
            path,
            label: t('search.conclude'),
            shortLabel: t('search.conclude'),
            icon: <Check size={18} />,
            onPress: () => concludeRef.current(),
          },
          clearAction,
        ]
      : [
      {
        id: 'apply',
        path: '/search/filters',
        label: t('search.apply'),
        shortLabel: t('search.apply_short'),
        icon: <Search size={18} />,
        onPress: () => applyRef.current(),
      },
      {
        id: 'preset',
        path: '/search/filters',
        label: t('search.save_preset'),
        shortLabel: t('search.save_preset'),
        icon: <BookmarkPlus size={18} />,
        onPress: () => presetRef.current(),
      },
      {
        id: 'load',
        path: '/search/filters',
        label: t('search.load_preset'),
        shortLabel: t('search.load_preset'),
        icon: <BookmarkCheck size={18} />,
        onPress: () => loadRef.current(),
      },
      clearAction,
    ];
    setActions(list);
    return () => clearActions(list);
  }, [clearActions, setActions, t, editing]);

  // A fileira de abas gruda logo abaixo da topBar ao rolar. Quando ela fica
  // presa, a linha divisória passa a ficar abaixo dela (e não no vão da
  // topBar): o data-pinned troca a linha de lugar sem re-render por pixel.
  const tabsRowRef = usePinnedRow<HTMLDivElement>();

  const tabs = [
    { value: 'info', icon: FileText, label: t('search.tab_info') },
    { value: 'tags', icon: Tags, label: t('search.tab_tags') },
    { value: 'exclude', icon: CircleSlash, label: t('search.tab_exclude') },
    { value: 'stats', icon: BarChart3, label: t('search.tab_stats') },
    { value: 'sort', icon: ArrowUpDown, label: t('search.tab_sort') },
  ];

  return (
    <CollapsingPage title={t('search.advanced_title')}>
      <Tabs value={tab} onValueChange={setTab} className="gap-4">
        {/* Mesmo desenho das abas da Biblioteca: pílula com ícone e o rótulo
            da aba ativa abrindo ao lado. A fileira fica à esquerda e gruda
            logo abaixo da topBar enquanto a tela rola. O `before` cobre a
            linha da topBar quando ela prende; o `after` desenha a linha abaixo
            da própria fileira (largura toda, como a da topBar). */}
        <div
          ref={tabsRowRef}
          className="sticky top-[calc(env(safe-area-inset-top)+3rem)] z-40 -mt-1 flex bg-background pb-2 pt-1 before:pointer-events-none before:absolute before:left-1/2 before:top-0 before:h-1 before:w-screen before:-translate-x-1/2 before:bg-background after:pointer-events-none after:absolute after:bottom-0 after:left-1/2 after:h-px after:w-screen after:-translate-x-1/2 after:bg-border after:opacity-0 after:transition-opacity after:duration-200 data-[pinned=true]:after:opacity-100"
        >
          <TabsList data-no-screen-swipe className="w-auto">
            {tabs.map(({ value, icon: Icon, label }) => (
              <TabsTrigger key={value} value={value} aria-label={label} className="gap-0 px-2.5">
                <Icon size={18} />
                <span
                  className={cn(
                    'overflow-hidden whitespace-nowrap text-xs font-bold transition-all duration-300 ease-out',
                    tab === value ? 'ml-1.5 max-w-[120px] translate-x-0 opacity-100' : 'ml-0 max-w-0 -translate-x-2 opacity-0',
                  )}
                >
                  {label}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="info">
          <SettingsSection title={t('search.work_info')}>
            <div className="space-y-4 py-3">
              <Field label={t('search.any_field')}>
                <Input value={anyField} onChange={(e) => setAnyField(e.target.value)} placeholder={t('search.any_field_ph')} />
              </Field>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label={t('search.work_title')}>
                  <Input value={draft.title ?? ''} onChange={(e) => set({ title: e.target.value })} />
                </Field>
                <Field label={t('search.author')}>
                  <Input value={draft.creators ?? ''} onChange={(e) => set({ creators: e.target.value })} />
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label={t('search.date')}>
                  <Input value={draft.date ?? ''} onChange={(e) => set({ date: e.target.value })} placeholder={t('search.date_ph')} />
                </Field>
                <Field label={t('search.word_count')}>
                  <Input value={draft.wordCount ?? ''} onChange={(e) => set({ wordCount: e.target.value })} placeholder={t('search.word_count_ph')} />
                </Field>
              </div>
              <Field label={t('search.language')}>
                {/* O Radix monta todos os itens do Select num fragmento oculto
                    mesmo fechado; com ~60 idiomas isso segurava a abertura da
                    tela. Os itens só entram no DOM quando o menu abre. */}
                <Select
                  value={currentLang}
                  open={langOpen}
                  onOpenChange={setLangOpen}
                  onValueChange={(v) => set({ language: v === LANG_ANY ? undefined : v })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>{langLabel}</SelectValue>
                  </SelectTrigger>
                  {langOpen && (
                    <SelectContent>
                      <SelectItem value={LANG_ANY}>{t('search.all')}</SelectItem>
                      {LANGUAGE_OPTIONS.filter((o) => o.value !== '').map((o) => (
                        <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  )}
                </Select>
              </Field>
              <Field label={t('search.status')}>
                <RadioGroup
                  value={draft.complete === true ? 'complete' : draft.complete === false ? 'ongoing' : 'all'}
                  onValueChange={(v) => set({ complete: v === 'complete' ? true : v === 'ongoing' ? false : null })}
                >
                  <RadioRow value="all" id="status-all" label={t('search.all')} />
                  <RadioRow value="complete" id="status-complete" label={t('search.complete')} />
                  <RadioRow value="ongoing" id="status-ongoing" label={t('search.ongoing')} />
                </RadioGroup>
              </Field>
              <Field label={t('search.crossovers')}>
                <RadioGroup
                  value={(draft.crossover ?? '') === '' ? 'include' : draft.crossover === 'F' ? 'exclude' : 'only'}
                  onValueChange={(v) => set({ crossover: v === 'exclude' ? 'F' : v === 'only' ? 'T' : '' })}
                >
                  <RadioRow value="include" id="cross-include" label={t('search.crossover_include')} />
                  <RadioRow value="exclude" id="cross-exclude" label={t('search.crossover_exclude')} />
                  <RadioRow value="only" id="cross-only" label={t('search.crossover_only')} />
                </RadioGroup>
              </Field>
              <CheckRow
                id="single-chapter"
                checked={!!draft.singleChapter}
                onChange={(v) => set({ singleChapter: v })}
                label={t('search.single_chapter')}
              />
            </div>
          </SettingsSection>
        </TabsContent>

        <TabsContent value="tags" className="space-y-2">
          <SettingsSection title={t('search.work_tags')}>
            <div className="space-y-4 py-3">
              <Field label={t('search.fandom')}>
                <Input value={draft.fandom ?? ''} onChange={(e) => set({ fandom: e.target.value })} placeholder={t('search.characters_ph')} />
              </Field>
              <Field label={t('search.characters')}>
                <Input value={draft.characters ?? ''} onChange={(e) => set({ characters: e.target.value })} placeholder={t('search.characters_ph')} />
              </Field>
              <Field label={t('search.relationships')}>
                <Input value={draft.relationships ?? ''} onChange={(e) => set({ relationships: e.target.value })} placeholder={t('search.relationships_ph')} />
              </Field>
              <Field label={t('search.additional_tags')}>
                <Input value={draft.additionalTags ?? ''} onChange={(e) => set({ additionalTags: e.target.value })} placeholder={t('search.additional_tags_ph')} />
              </Field>
            </div>
          </SettingsSection>

          <SettingsSection title={t('search.rating')}>
            <div className="py-3">
              <RadioGroup
                value={draft.ratingId == null ? 'any' : String(draft.ratingId)}
                onValueChange={(v) => set({ ratingId: v === 'any' ? null : Number(v) })}
              >
                <RadioRow value="any" id="rating-any" label={t('search.all')} />
                {RATING_IDS.map((id) => (
                  <RadioRow key={id} value={String(id)} id={`rating-${id}`} label={RATING_LABELS[id]?.[lang] ?? String(id)} />
                ))}
              </RadioGroup>
            </div>
          </SettingsSection>

          <SettingsSection title={t('search.warnings')}>
            <div className="grid gap-2.5 py-3">
              {WARNING_IDS.map((id) => (
                <CheckRow
                  key={id}
                  id={`warn-${id}`}
                  checked={!!draft.warningIds?.includes(id)}
                  onChange={() => set({ warningIds: toggleList(draft.warningIds, id) })}
                  label={WARNING_LABELS[id]?.[lang] ?? String(id)}
                />
              ))}
            </div>
          </SettingsSection>

          <SettingsSection title={t('search.categories')}>
            <div className="grid gap-2.5 py-3">
              {CATEGORY_IDS.map((id) => (
                <CheckRow
                  key={id}
                  id={`cat-${id}`}
                  checked={!!draft.categoryIds?.includes(id)}
                  onChange={() => set({ categoryIds: toggleList(draft.categoryIds, id) })}
                  label={CATEGORY_LABELS[id] ?? String(id)}
                />
              ))}
            </div>
          </SettingsSection>
        </TabsContent>

        <TabsContent value="exclude">
          <SettingsSection title={t('search.exclude_section')}>
            <div className="space-y-4 py-3">
              <Field label={t('search.exclude')}>
                <Input value={draft.excluded ?? ''} onChange={(e) => set({ excluded: e.target.value })} placeholder={t('search.exclude_ph')} />
              </Field>
            </div>
          </SettingsSection>
        </TabsContent>

        <TabsContent value="stats">
          <SettingsSection title={t('search.stats')}>
            <div className="grid grid-cols-2 gap-4 py-3">
              <Field label={t('search.hits')}>
                <Input value={draft.hits ?? ''} onChange={(e) => set({ hits: e.target.value })} placeholder={t('search.hits_ph')} />
              </Field>
              <Field label={t('search.sort_kudos')}>
                <Input value={draft.kudos ?? ''} onChange={(e) => set({ kudos: e.target.value })} placeholder={t('search.kudos_ph')} />
              </Field>
              <Field label={t('search.sort_comments')}>
                <Input value={draft.comments ?? ''} onChange={(e) => set({ comments: e.target.value })} placeholder={t('search.comments_ph')} />
              </Field>
              <Field label={t('search.sort_bookmarks')}>
                <Input value={draft.bookmarks ?? ''} onChange={(e) => set({ bookmarks: e.target.value })} placeholder={t('search.bookmarks_ph')} />
              </Field>
            </div>
          </SettingsSection>
        </TabsContent>

        <TabsContent value="sort">
          <SettingsSection title={t('search.sort')}>
            <div className="space-y-4 py-3">
              <Field label={t('search.sort')}>
                <RadioGroup
                  value={draft.sortBy ?? 'revised_at'}
                  onValueChange={(v) => set({ sortBy: v })}
                >
                  {SORT_OPTIONS.map((o, i) => (
                    <RadioRow key={o.value} value={o.value} id={`sort-${i}`} label={t(o.labelKey)} />
                  ))}
                </RadioGroup>
              </Field>
              <Field label={t('search.direction')}>
                <RadioGroup
                  value={draft.sortDirection ?? 'desc'}
                  onValueChange={(v) => set({ sortDirection: v as 'asc' | 'desc' })}
                >
                  <RadioRow value="desc" id="dir-desc" label={t('search.dir_desc')} />
                  <RadioRow value="asc" id="dir-asc" label={t('search.dir_asc')} />
                </RadioGroup>
              </Field>
            </div>
          </SettingsSection>
        </TabsContent>
      </Tabs>

      <Dialog open={presetOpen} onOpenChange={setPresetOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-base font-bold">{t('search.preset_title')}</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              confirmPreset();
            }}
          >
            <Field label={t('search.preset_name')}>
              <Input
                value={presetTitle}
                onChange={(e) => setPresetTitle(e.target.value)}
                placeholder={t('search.preset_name_ph')}
                autoFocus
              />
            </Field>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPresetOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit">
                {t('search.preset_save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={loadOpen} onOpenChange={setLoadOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-base font-bold">{t('search.load_preset')}</DialogTitle>
          </DialogHeader>
          {searchPresets.length > 0 ? (
            <div className="-my-2 max-h-[60dvh] overflow-y-auto">
              {searchPresets.map((p) => (
                <Button
                  key={p.id}
                  type="button"
                  variant="ghost"
                  onClick={() => loadPreset(p.id)}
                  className="h-auto w-full justify-start gap-2.5 rounded-none px-0 py-3 text-left font-bold"
                >
                  <BookmarkCheck size={18} className="shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate text-[15px]">{p.name}</span>
                </Button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t('search.empty_presets')}</p>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-base font-bold">{t('search.preset_changes_title')}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{t('search.preset_changes_body')}</p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="button" onClick={confirmEdit}>
              {t('search.preset_save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </CollapsingPage>
  );
}
