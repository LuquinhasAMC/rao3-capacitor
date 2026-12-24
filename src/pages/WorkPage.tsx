import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  Bookmark, Download, Share2, Star, Eye, BookOpen,
  ChevronRight, Check, Play, X,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { Checkbox } from '../components/ui/checkbox';
import { Badge } from '../components/ui/badge';
import { Progress } from '../components/ui/progress';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../components/ui/tabs';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '../components/ui/accordion';
import { WorkSymbols } from '../components/WorkSymbols';
import { ProgressRing } from '../components/ProgressRing';
import { Loading, ErrorState } from '../components/States';
import { CollapsingPage } from '../components/CollapsingPage';
import { WorkTopBar } from '../components/WorkTopBar';
import { BottomActionsBridge } from '../components/BottomActionsBridge';
import { useScreenScrollEffect } from '../navigation/screen-scroll';
import { usePinnedRow } from '../hooks/usePinnedRow';
import { getChapter, getWorkDetails } from '../services/ao3';
import { cache } from '../services/cache';
import type { WorkDetail, WorkChapterEntry } from '../types/work';
import { useWorkStore } from '../store/useWorkStore';
import { isCancelError } from '../services/cancel';
import { formatCount, nowIso } from '../utils/format';
import { shareText } from '../lib/share';
import { storage } from '../services/storage';
import { AO3_URL } from '../constants/ao3';
import { lightHaptic } from '../lib/haptics';
import { notifyError } from '../lib/notify';
import { useSettingsStore } from '../store/useSettingsStore';
import { isTestWorkId } from '../services/testWorks';
import { cn, compactNumber } from '../lib/utils';

const MATURE_OK_KEY = 'rao3.mature_ok';

function isMatureAccepted(workId: string): boolean {
  try {
    return (storage.get<string[]>(MATURE_OK_KEY) ?? []).includes(workId);
  } catch {
    return false;
  }
}

function acceptMature(workId: string): void {
  try {
    const list = storage.get<string[]>(MATURE_OK_KEY) ?? [];
    if (!list.includes(workId)) storage.set(MATURE_OK_KEY, [...list, workId].slice(-200));
  } catch { /* segue */ }
}

/** Indicador compacto: só ícone + valor, em uma única fileira. */
function StatItem({ icon, value }: { icon: React.ReactNode; value: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-[12px]">
      <span className="shrink-0 text-muted-foreground">{icon}</span>
      <span className="truncate font-bold leading-none tabular-nums">{value}</span>
    </span>
  );
}

function ActionPill({
  icon,
  label,
  onClick,
  active,
  disabled,
  ariaLabel,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  return (
    <Button
      variant="ghost"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel ?? label}
      className="h-auto w-full flex-col gap-1.5 px-0 py-0 hover:bg-transparent"
    >
      <span
        className={cn(
          'flex h-11 w-20 items-center justify-center rounded-full bg-muted text-foreground transition-colors',
          active && 'bg-foreground text-background',
        )}
      >
        {icon}
      </span>
      <span className="text-[11px] font-bold leading-none">{label}</span>
    </Button>
  );
}

function TagGroup({ title, items, limit = 12 }: { title: string; items: string[]; limit?: number }) {
  if (items.length === 0) return null;
  // Tags grandes quebram linha dentro do próprio chip (sem estourar a tela).
  const chip = 'h-auto max-w-full rounded-2xl px-2.5 py-1 text-left leading-snug whitespace-normal [overflow-wrap:anywhere]';
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-bold text-muted-foreground">{title}</p>
      <div className="flex flex-wrap gap-1.5">
        {items.slice(0, limit).map((tag) => <Badge key={tag} variant="outline" className={chip}>{tag}</Badge>)}
        {items.length > limit && <Badge variant="outline" className={chip}>+{items.length - limit}</Badge>}
      </div>
    </div>
  );
}

function MetaRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border/60 px-1 py-2.5 text-sm last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-bold">{value}</span>
    </div>
  );
}

/** Resumo com limite de 10 linhas e "mostrar mais" só quando necessário. */
function ClampedSummary({ text, emptyLabel }: { text: string; emptyLabel: string }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const ref = useRef<HTMLParagraphElement>(null);

  useLayoutEffect(() => {
    if (expanded) return;
    const el = ref.current;
    if (!el) return;
    const measure = () => setOverflows(el.scrollHeight > el.clientHeight + 2);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text, expanded]);

  return (
    <div>
      <p
        ref={ref}
        className={cn('text-[15px] leading-relaxed', !expanded && 'line-clamp-10')}
      >
        {text || emptyLabel}
      </p>
      {overflows && (
        <Button
          variant="link"
          size="sm"
          onClick={() => setExpanded((e) => !e)}
          className="mt-1 h-auto p-0 text-[13px] font-bold text-muted-foreground"
        >
          {expanded ? t('work.read_less') : t('work.read_more')}
        </Button>
      )}
    </div>
  );
}

export function WorkPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const pathname = useLocation().pathname;
  // A barra de ação só entra quando os botões principais da página (ler,
  // salvar, baixar, compartilhar) saem do campo de visão ao rolar.
  const [barShown, setBarShown] = useState(false);
  const mainActionsRef = useRef<HTMLDivElement>(null);
  useScreenScrollEffect(() => {
    const el = mainActionsRef.current;
    if (!el) return;
    const scroller = el.closest<HTMLElement>('[data-screen-scroller]');
    const visibleTop = (scroller?.getBoundingClientRect().top ?? 0) + 56;
    const next = el.getBoundingClientRect().bottom <= visibleTop;
    setBarShown((cur) => (cur === next ? cur : next));
  });
  const tabsRowRef = usePinnedRow<HTMLDivElement>();
  const [work, setWork] = useState<WorkDetail | null>(null);
  const [failed, setFailed] = useState<unknown | null>(null);
  const [downloading, setDownloading] = useState<{ done: number; total: number } | null>(null);
  const [offlineDone, setOfflineDone] = useState<number | null>(null);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [tab, setTab] = useState('about');
  const titleRef = useRef<HTMLDivElement>(null);
  const cancelDownload = useRef(false);
  const downloadCtrl = useRef<AbortController | null>(null);
  const isFav = useWorkStore((s) => (id ? s.favorites.includes(id) : false));
  const addFav = useWorkStore((s) => s.addToFavorites);
  const removeFav = useWorkStore((s) => s.removeFromFavorites);
  const setOffline = useWorkStore((s) => s.setOffline);
  const offlineEntry = useWorkStore((s) => (id ? s.offline[id] : undefined));
  const [matureOpen, setMatureOpen] = useState(false);
  const history = useWorkStore((s) => s.history);
  const loadCtrl = useRef<AbortController | null>(null);
  const aliveRef = useRef(true);

  const load = () => {
    if (!id) return;
    loadCtrl.current?.abort();
    const ctrl = new AbortController();
    loadCtrl.current = ctrl;
    setFailed(null); setWork(null);
    getWorkDetails(id, { signal: ctrl.signal }).then((w) => {
      if (!aliveRef.current) return;
      setWork(w);
      // Aviso de conteúdo sensível: 1x por obra (respeita o ajuste).
      if (
        w.rating === 'Explicit'
        && useSettingsStore.getState().contentWarnings
        && !isMatureAccepted(w.id)
      ) {
        setMatureOpen(true);
      }
    }).catch((e: unknown) => {
      if (!aliveRef.current || isCancelError(e)) return;
      setFailed(e);
      notifyError(e);
    });
  };
  /* eslint-disable react-hooks/set-state-in-effect -- busca de dados na montagem */
  useEffect(() => {
    aliveRef.current = true;
    load();
    return () => {
      aliveRef.current = false;
      loadCtrl.current?.abort();
      // Download em andamento não sobrevive à saída da tela.
      cancelDownload.current = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  /* eslint-enable react-hooks/set-state-in-effect */

  if (failed) {
    return (
      <CollapsingPage title={t('work.title')}>
        <ErrorState error={failed} onRetry={load} retryLabel={t('common.retry')} />
      </CollapsingPage>
    );
  }
  if (!work) {
    return (
      <CollapsingPage title={t('work.title')}>
        <div className="pt-8"><Loading /></div>
      </CollapsingPage>
    );
  }

  const last = history.find((h) => h.workId === work.id);
  const targetChapter = last?.lastChapterId ?? work.chapters[0]?.id ?? work.id;
  const lastIndex = last
    ? work.chapters.find((c) => c.id === last.lastChapterId)?.index ?? last.chapterNumber ?? 0
    : 0;
  const chapterPercent = (c: WorkChapterEntry): number => {
    const stored = last?.chapterProgress?.[c.id];
    if (typeof stored === 'number') return Math.max(0, Math.min(100, stored));
    if (last && c.id === last.lastChapterId) return Math.max(0, Math.min(100, last.progressPercent));
    if (last && lastIndex > 0 && c.index < lastIndex) return 100;
    return 0;
  };
  const openChapter = (c: WorkChapterEntry) => { void lightHaptic(); navigate(`/chapter/${c.id}?workId=${work.id}`); };
  const readChapter = () => openChapter({ index: 0, id: targetChapter, title: '', publishedAt: '' });
  const toggleFav = () => { void lightHaptic(); if (isFav) removeFav(work.id); else addFav(work); };
  const shareWork = () => void shareText(
    isTestWorkId(work.id)
      ? `${work.title} — ${work.author}`
      : `${AO3_URL}/works/${work.id}`,
  );
  const done = work.stats.chaptersTotal !== null && work.stats.chaptersPosted > 0
    && work.stats.chaptersTotal === work.stats.chaptersPosted;
  const isSingle = work.chapters.length <= 1 && !work.chaptersUnknown;

  // Lista de capítulos para o modal de download (obra sem índice ainda tem o
  // capítulo único, que é a própria obra).
  const downloadChaptersList = work.chapters.length > 0
    ? work.chapters
    : [{ index: 1, id: work.id, title: work.title, publishedAt: '' }];
  const downloadedIds = offlineEntry?.chapterIds ?? [];
  const pendingChapters = downloadChaptersList.filter((c) => !downloadedIds.includes(c.id));
  const allPendingPicked = pendingChapters.length > 0 && picked.length === pendingChapters.length;

  const openDownload = () => {
    // Já vem com os que faltam marcados; os baixados ficam travados e marcados.
    setPicked(pendingChapters.map((c) => c.id));
    setDownloadOpen(true);
  };

  // Continuando a leitura numa obra com vários capítulos, a barra mostra o
  // número do capítulo atual no lugar do ícone de play.
  const currentChapterNumber = last
    ? (work.chapters.find((c) => c.id === last.lastChapterId)?.index ?? last.chapterNumber ?? lastIndex)
    : 0;
  const showChapterNumber = !!last && !isSingle && currentChapterNumber > 0;
  const readLabel = last
    ? (currentChapterNumber > 0
        ? `${t('library.chapter_short')} ${compactNumber(currentChapterNumber)}`
        : t('work.continue'))
    : t('work.start');
  const barActions = [
    {
      id: 'read',
      path: pathname,
      label: readLabel,
      shortLabel: readLabel,
      icon: last ? (
        <ProgressRing
          value={last.progressPercent}
          size={20}
          stroke={2}
          trackClassName="stroke-current opacity-30"
          indicatorClassName="stroke-current"
        >
          {showChapterNumber ? (
            <span className="text-[10px] font-bold leading-none tabular-nums">{compactNumber(currentChapterNumber)}</span>
          ) : (
            <Play size={12} className="size-3" />
          )}
        </ProgressRing>
      ) : (
        <Play size={18} />
      ),
      onPress: readChapter,
    },
    {
      id: 'fav',
      path: pathname,
      label: isFav ? t('work.saved') : t('work.save'),
      shortLabel: isFav ? t('work.saved') : t('work.save'),
      icon: <Bookmark size={18} fill={isFav ? 'currentColor' : 'none'} />,
      onPress: toggleFav,
    },
    {
      id: 'download',
      path: pathname,
      label: t('work.download'),
      shortLabel: t('work.download'),
      icon: <Download size={18} />,
      onPress: openDownload,
    },
    {
      id: 'share',
      path: pathname,
      label: t('work.share'),
      shortLabel: t('work.share'),
      icon: <Share2 size={18} />,
      onPress: shareWork,
    },
  ];
  const barVersion = `${isFav}|${downloading !== null}|${offlineEntry?.chapterIds.length ?? 0}|${readLabel}|${currentChapterNumber}`;

  const togglePick = (chapterId: string) => {
    setPicked((cur) => (cur.includes(chapterId) ? cur.filter((x) => x !== chapterId) : [...cur, chapterId]));
  };

  const downloadChapters = async (ids: string[]) => {
    if (downloading || ids.length === 0) return;
    cancelDownload.current = false;
    downloadCtrl.current?.abort();
    const ctrl = new AbortController();
    downloadCtrl.current = ctrl;
    setOfflineDone(null);
    setDownloadOpen(false);
    const list = downloadChaptersList.filter((c) => ids.includes(c.id));
    setDownloading({ done: 0, total: list.length });
    // O registro offline é a união do que já estava baixado com o que ficou em
    // cache nesta rodada (baixar de novo só completa a coleção).
    const savedIds: string[] = [...downloadedIds];
    for (let i = 0; i < list.length; i++) {
      if (cancelDownload.current || ctrl.signal.aborted) break;
      const ch = list[i]!;
      if (!savedIds.includes(ch.id)) {
        if (!(await cache.getChapter(`${work.id}:${ch.id}`))) {
          try {
            await getChapter(ch.id, work.id, { signal: ctrl.signal });
          } catch { /* segue para o próximo */ }
        }
        if (await cache.getChapter(`${work.id}:${ch.id}`)) savedIds.push(ch.id);
      }
      setDownloading({ done: i + 1, total: list.length });
    }
    const cancelled = cancelDownload.current || ctrl.signal.aborted;
    setDownloading(null);
    if (!cancelled && savedIds.length > 0) {
      // Mantém a ordem da obra, para a lista offline seguir a numeração real.
      const order = new Map(downloadChaptersList.map((c, i) => [c.id, i]));
      savedIds.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
      setOfflineDone(savedIds.length);
      setOffline({
        id: work.id, title: work.title, author: work.author,
        nChapters: savedIds.length, chapterIds: savedIds,
        // Preserva a data do primeiro download ao completar depois.
        downloadedAt: offlineEntry?.downloadedAt ?? nowIso(),
        rating: work.rating,
        symbols: work.symbols,
        language: work.language,
        chapterTitles: Object.fromEntries(downloadChaptersList.map((c) => [c.id, c.title])),
        chapterNumbers: Object.fromEntries(downloadChaptersList.map((c) => [c.id, c.index])),
      });
    } else if (!cancelled) {
      notifyError(new Error(t('work.download_failed')));
    }
  };

  const aboutContent = (
    <div className="space-y-4">
      <ClampedSummary text={work.summary} emptyLabel={t('work.no_summary')} />
      <Accordion type="multiple">
        <AccordionItem value="tags">
          <AccordionTrigger className="text-sm font-bold">{t('work.tags')}</AccordionTrigger>
          <AccordionContent className="space-y-4">
            <TagGroup title={t('work.fandoms')} items={work.fandoms} limit={10} />
            <TagGroup title={t('work.relationships')} items={work.relationships} />
            <TagGroup title={t('work.characters')} items={work.characters} />
            <TagGroup title={t('work.tags')} items={work.freeforms} limit={24} />
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="details">
          <AccordionTrigger className="text-sm font-bold">{t('work.details')}</AccordionTrigger>
          <AccordionContent>
            <MetaRow label={t('work.status')} value={done ? t('work.done') : t('work.ongoing')} />
            <MetaRow label={t('work.language')} value={work.language} />
            <MetaRow label={t('work.bookmarks')} value={formatCount(work.stats.bookmarks)} />
            <MetaRow label={t('work.comments')} value={formatCount(work.stats.comments)} />
            {!!work.publishedAt && <MetaRow label={t('work.published_at')} value={work.publishedAt} />}
            {!!work.updatedAt && <MetaRow label={t('work.updated_at')} value={work.updatedAt} />}
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );

  const chaptersList = work.chaptersUnknown && work.chapters.length === 0 ? (
    <div className="flex flex-col items-center py-8 text-center">
      <p className="text-sm text-muted-foreground">{t('work.chapters_error')}</p>
      <Button variant="outline" className="mt-3" onClick={load}>{t('common.retry')}</Button>
    </div>
  ) : (
    <div className="overflow-hidden rounded-3xl bg-card shadow-sm ring-1 ring-foreground/5 dark:ring-foreground/10">
      {work.chapters.map((c) => {
        const pct = chapterPercent(c);
        const opened = last?.chapterProgress?.[c.id] != null || last?.lastChapterId === c.id;
        const isLastRead = last?.lastChapterId === c.id;
        const isRead = pct >= 100;
        return (
          <Button
            key={c.id}
            variant="ghost"
            onClick={() => openChapter(c)}
            className="flex h-auto w-full items-center justify-start gap-3 whitespace-normal rounded-none border-b border-border/60 px-4 py-3 text-left last:border-0 hover:bg-muted/60"
          >
            {/* O progresso vira um anel em volta do número do capítulo, com a
                porcentagem logo abaixo da bolinha. Só mostra quando o capítulo
                já foi aberto alguma vez. */}
            <span className="flex shrink-0 flex-col items-center gap-1">
              <ProgressRing value={opened ? pct : 0} size={42} stroke={3}>
                <span
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full bg-muted text-[13px] font-bold',
                    isLastRead && 'bg-foreground text-background',
                  )}
                >
                  {c.index}
                </span>
              </ProgressRing>
              {opened && (
                <span className="text-[10px] font-bold leading-none tabular-nums text-muted-foreground">
                  {Math.round(pct)}%
                </span>
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn('block truncate text-sm', isRead ? 'text-muted-foreground' : 'font-bold')}>{c.title}</span>
              {!!c.publishedAt && <span className="block text-xs text-muted-foreground">{c.publishedAt}</span>}
            </span>
            {isRead ? <Check size={18} className="shrink-0 text-muted-foreground" /> : <ChevronRight size={18} className="shrink-0 text-muted-foreground" />}
          </Button>
        );
      })}
    </div>
  );

  return (
    <>
      {/* O header fica dentro do bloco com min-height: assim a altura dele já
          conta no conteúdo e a rolagem mínima é exatamente o necessário para
          cobrir título + autor (sem sobra de rolagem vazia). */}
      <div style={{ minHeight: 'calc(100% + var(--work-topbar-collapse, 96px))' }}>
        <WorkTopBar title={work.title} titleRef={titleRef} />
      {/* Herói: só título e autor, com fundo levemente acentuado. */}
      <section className="border-b border-border/50 bg-muted/55">
        <div className="content-col px-4 pb-14 pt-3">
          <div ref={titleRef}>
            <h1 className="line-clamp-2 text-[28px] font-bold leading-[1.12] tracking-tight">{work.title}</h1>
            <p className="mt-1.5 truncate text-[13px] text-muted-foreground">
              {t('common.by')} {work.author}
            </p>
          </div>
        </div>
      </section>

      <div className="content-col px-4 pb-[calc(var(--nav-bottom-space)+1rem)]">
        {/* Ícone/capa: ~25% sobre o herói e ~75% na parte inferior. */}
        <div className="relative z-10 -mt-8 flex items-stretch gap-3">
          <div className="flex shrink-0 items-center justify-center rounded-[24px] border border-border bg-card p-2.5 shadow-lg">
            <WorkSymbols symbols={work.symbols} size={50} radius={14} />
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-4 pt-8">
            {/* Uma fileira, só ícone + dado, alinhada à esquerda logo acima do
                botão de ler. */}
            <div className="flex min-w-0 flex-nowrap items-center justify-start gap-3 overflow-hidden px-1 text-muted-foreground">
              <StatItem icon={<Star size={13} />} value={formatCount(work.stats.kudos)} />
              <StatItem icon={<Eye size={13} />} value={formatCount(work.stats.hits)} />
              <StatItem
                icon={<BookOpen size={13} />}
                value={work.stats.chapters || String(work.nChapters)}
              />
            </div>
            <Button
              size="sm"
              className="h-10 w-full gap-2 rounded-full"
              onClick={readChapter}
            >
              {/* Com progresso, o play fica dentro de um anel na cor do texto
                  do botão (o mesmo traço do texto, só mais apagado na trilha). */}
              {last ? (
                <ProgressRing
                  value={last.progressPercent}
                  size={20}
                  stroke={2}
                  trackClassName="stroke-current opacity-30"
                  indicatorClassName="stroke-current"
                >
                  {showChapterNumber ? (
                    <span className="text-[10px] font-bold leading-none tabular-nums">{compactNumber(currentChapterNumber)}</span>
                  ) : (
                    <Play size={12} className="size-3" />
                  )}
                </ProgressRing>
              ) : (
                <Play size={14} />
              )}
              <span className="min-w-0 truncate">{readLabel}</span>
            </Button>
          </div>
        </div>

        {/* Ações maiores: ícone em pílula + texto embaixo. Continuam no
            lugar: ao rolar saem do campo de visão e entram na barra de ação. */}
        <div ref={mainActionsRef} className="mt-5 grid grid-cols-3 gap-3">
          <ActionPill
            icon={<Bookmark size={22} fill={isFav ? 'currentColor' : 'none'} />}
            label={isFav ? t('work.saved') : t('work.save')}
            active={isFav}
            onClick={toggleFav}
            ariaLabel={isFav ? t('work.saved') : t('work.save')}
          />
          <ActionPill
            icon={<Download size={22} />}
            label={t('work.download')}
            disabled={downloading !== null}
            onClick={openDownload}
          />
          <ActionPill
            icon={<Share2 size={22} />}
            label={t('work.share')}
            onClick={shareWork}
          />
        </div>

        {(downloading || offlineDone !== null || offlineEntry) && (
          <div className="mt-3 rounded-2xl bg-muted px-4 py-3">
            {downloading ? (
              <>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-muted-foreground">
                    {t('work.downloading', { done: downloading.done, total: downloading.total })}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => { cancelDownload.current = true; downloadCtrl.current?.abort(); }}
                    className="h-auto gap-1 p-0 text-xs font-bold text-foreground"
                    aria-label={t('work.cancel')}
                  >
                    <X size={14} /> {t('work.cancel')}
                  </Button>
                </div>
                <Progress value={downloading.total > 0 ? (downloading.done / downloading.total) * 100 : 0} className="h-1.5" />
              </>
            ) : offlineDone !== null ? (
              <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                <Check size={14} /> {t('work.offline_done', { n: offlineDone })}
              </p>
            ) : (
              <Button
                variant="ghost"
                onClick={() => navigate(`/offline/${work.id}`)}
                className="h-auto w-full justify-start gap-1.5 p-0 text-xs font-bold"
              >
                <Download size={14} /> {t('work.offline_saved', { n: offlineEntry?.nChapters ?? 0 })}
                <ChevronRight size={14} className="ml-auto" />
              </Button>
            )}
          </div>
        )}

        {/* Metadados | Capítulos (one-shot mostra só os metadados) */}
        {isSingle ? (
          <div className="mt-5 pb-4">{aboutContent}</div>
        ) : (
          <Tabs value={tab} onValueChange={setTab} className="mt-5">
            {/* Mesmo esquema da barra de pesquisa: a fileira gruda logo abaixo
                da topBar e, presa, a linha divisória passa a ficar abaixo dela. */}
            <div
              ref={tabsRowRef}
              className="sticky top-[calc(env(safe-area-inset-top)+3rem)] z-40 -mx-4 -mt-1 flex bg-background px-4 pb-2 pt-1 before:pointer-events-none before:absolute before:left-1/2 before:top-0 before:h-1 before:w-screen before:-translate-x-1/2 before:bg-background after:pointer-events-none after:absolute after:bottom-0 after:left-1/2 after:h-px after:w-screen after:-translate-x-1/2 after:bg-border after:opacity-0 after:transition-opacity after:duration-200 data-[pinned=true]:after:opacity-100"
            >
              <TabsList
                data-no-screen-swipe
                className="grid w-full shrink-0 grid-cols-2 items-stretch gap-1 rounded-full p-1"
                style={{ height: 48 }}
              >
                <TabsTrigger value="about" className="h-full min-w-0 rounded-full px-2 text-[13px]">
                  <span className="truncate">{t('work.about')}</span>
                </TabsTrigger>
                <TabsTrigger value="chapters" className="h-full min-w-0 rounded-full px-2 text-[13px]">
                  <span className="truncate">{t('work.chapters')} ({work.nChapters})</span>
                </TabsTrigger>
              </TabsList>
            </div>
            <TabsContent value="about" className="mt-4 pb-4">{aboutContent}</TabsContent>
            <TabsContent value="chapters" className="mt-4 pb-4">{chaptersList}</TabsContent>
          </Tabs>
        )}
      </div>

      </div>

      <BottomActionsBridge show={barShown} items={barActions} version={barVersion} />

      {/* Download por capítulos: os já baixados aparecem marcados e travados,
          e o que faltar vem pré-selecionado. */}
      <Dialog open={downloadOpen} onOpenChange={setDownloadOpen}>
        <DialogContent className="max-h-[85dvh]">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">{t('work.download_title')}</DialogTitle>
          </DialogHeader>

          <div className="-mt-2 flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-bold">
              <Checkbox
                checked={allPendingPicked ? true : picked.length > 0 ? 'indeterminate' : false}
                disabled={pendingChapters.length === 0}
                onCheckedChange={(v) => setPicked(v === true ? pendingChapters.map((c) => c.id) : [])}
                aria-label={t('work.download_select_all')}
              />
              <span>{t('work.download_select_all')}</span>
            </label>
            <Button
              size="sm"
              className="h-9 gap-1.5 px-3"
              disabled={picked.length === 0}
              aria-label={t('work.download_action', { n: picked.length })}
              onClick={() => void downloadChapters(picked)}
            >
              <Download size={16} />
              <span className="tabular-nums">{picked.length}</span>
            </Button>
          </div>

          <div className="-mx-2 max-h-[45dvh] overflow-y-auto overscroll-contain px-2">
            {pendingChapters.length === 0 && (
              <p className="px-2 py-3 text-xs font-bold text-muted-foreground">
                {t('work.download_all_saved')}
              </p>
            )}
            {downloadChaptersList.map((c) => {
              const saved = downloadedIds.includes(c.id);
              const active = saved || picked.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  disabled={saved}
                  aria-pressed={active}
                  onClick={() => togglePick(c.id)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors',
                    saved ? 'cursor-default opacity-60' : 'hover:bg-muted/60',
                  )}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-[13px] font-bold">
                    {c.index}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">
                      {c.title || t('work.chapter_fallback', { n: c.index })}
                    </span>
                    {saved && (
                      <span className="text-[11px] font-bold text-primary">{t('work.downloaded')}</span>
                    )}
                  </span>
                  <span
                    className={cn(
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
                      active ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
                    )}
                  >
                    {active && <Check size={13} strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
          </div>

          <DialogFooter>
            <Button variant="outline" className="w-full" onClick={() => setDownloadOpen(false)}>
              {t('common.cancel')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={matureOpen} onOpenChange={(o) => { if (!o) navigate(-1); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('work.mature_title')}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{t('work.mature_body')}</p>
          <div className="flex gap-2 pt-2">
            <Button variant="outline" className="flex-1" onClick={() => navigate(-1)}>
              {t('common.close')}
            </Button>
            <Button
              className="flex-1"
              onClick={() => {
                if (id) acceptMature(id);
                setMatureOpen(false);
              }}
            >
              {t('work.mature_proceed')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
