import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { RotateCcw, Search } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '../components/ui/accordion';
import { Button } from '../components/ui/button';
import { Checkbox } from '../components/ui/checkbox';
import { Input } from '../components/ui/input';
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

/** Pesquisa avançada no modelo do CO3: acordeões com radio e checkbox shadcn. */
export function SearchFiltersPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const stored = useExploreStore((s) => s.filters);
  const setFilters = useExploreStore((s) => s.setFilters);
  const storedQuery = useExploreStore((s) => s.query);
  const submitAdvanced = useExploreStore((s) => s.submitAdvanced);
  const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';

  const [anyField, setAnyField] = useState(storedQuery);
  const [draft, setDraft] = useState<SearchFilters>({ ...stored });
  const set = (patch: Partial<SearchFilters>) => setDraft((d) => ({ ...d, ...patch }));

  const apply = () => {
    const clean: SearchFilters = {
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
    setFilters(clean);
    submitAdvanced(anyField, clean);
    navigate('/search/results');
  };

  const clear = () => {
    setFilters(DEFAULT_FILTERS);
    setAnyField('');
    submitAdvanced('', DEFAULT_FILTERS);
    navigate('/search/results');
  };

  return (
    <CollapsingPage title={t('search.advanced_title')}>
      <Accordion type="multiple" defaultValue={['info']}>
          <AccordionItem value="info">
            <AccordionTrigger>{t('search.work_info')}</AccordionTrigger>
            <AccordionContent className="space-y-4">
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
                <Select
                  value={draft.language || LANG_ANY}
                  onValueChange={(v) => set({ language: v === LANG_ANY ? undefined : v })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={LANG_ANY}>{t('search.all')}</SelectItem>
                    {LANGUAGE_OPTIONS.filter((o) => o.value !== '').map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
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
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="tags">
            <AccordionTrigger>{t('search.work_tags')}</AccordionTrigger>
            <AccordionContent className="space-y-4">
              <Field label={t('search.fandom')}>
                <Input value={draft.fandom ?? ''} onChange={(e) => set({ fandom: e.target.value })} placeholder={t('search.characters_ph')} />
              </Field>
              <Field label={t('search.rating')}>
                <RadioGroup
                  value={draft.ratingId == null ? 'any' : String(draft.ratingId)}
                  onValueChange={(v) => set({ ratingId: v === 'any' ? null : Number(v) })}
                >
                  <RadioRow value="any" id="rating-any" label={t('search.all')} />
                  {RATING_IDS.map((id) => (
                    <RadioRow key={id} value={String(id)} id={`rating-${id}`} label={RATING_LABELS[id]?.[lang] ?? String(id)} />
                  ))}
                </RadioGroup>
              </Field>
              <Field label={t('search.warnings')}>
                <div className="grid gap-2.5">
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
              </Field>
              <Field label={t('search.categories')}>
                <div className="grid gap-2.5">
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
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="exclude">
            <AccordionTrigger>{t('search.exclude_section')}</AccordionTrigger>
            <AccordionContent>
              <Field label={t('search.exclude')}>
                <Input value={draft.excluded ?? ''} onChange={(e) => set({ excluded: e.target.value })} placeholder={t('search.exclude_ph')} />
              </Field>
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="stats">
            <AccordionTrigger>{t('search.stats')}</AccordionTrigger>
            <AccordionContent className="grid grid-cols-2 gap-4">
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
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="sort">
            <AccordionTrigger>{t('search.sort')}</AccordionTrigger>
            <AccordionContent className="space-y-4">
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
              <Field label={t('search.sort')}>
                <RadioGroup
                  value={draft.sortDirection ?? 'desc'}
                  onValueChange={(v) => set({ sortDirection: v as 'asc' | 'desc' })}
                >
                  <RadioRow value="desc" id="dir-desc" label={t('search.dir_desc')} />
                  <RadioRow value="asc" id="dir-asc" label={t('search.dir_asc')} />
                </RadioGroup>
              </Field>
            </AccordionContent>
          </AccordionItem>
        </Accordion>

        <div className="mt-4 flex gap-2 border-t pt-3">
          <Button variant="outline" size="lg" className="flex-1" onClick={clear}>
            <RotateCcw /> {t('search.clear_filters')}
          </Button>
          <Button size="lg" className="flex-1" onClick={apply}>
            <Search /> {t('search.apply')}
          </Button>
        </div>
    </CollapsingPage>
  );
}
