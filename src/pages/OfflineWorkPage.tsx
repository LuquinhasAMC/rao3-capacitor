import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Calendar, Check, ChevronRight, Download, Play, Trash2, WifiOff } from 'lucide-react';
import { Button } from '../components/ui/button';
import { CollapsingPage } from '../components/CollapsingPage';
import { WorkTopBar } from '../components/WorkTopBar';
import { BottomActionsBridge } from '../components/BottomActionsBridge';
import { useScreenScrollEffect } from '../navigation/screen-scroll';
import { EmptyState } from '../components/States';
import { DeleteOfflineDialog } from '../components/DeleteOfflineDialog';
import { ProgressRing } from '../components/ProgressRing';
import { WorkSymbols } from '../components/WorkSymbols';
import { ratingStyle } from '../components/WorkCard';
import { useWorkStore } from '../store/useWorkStore';
import { cache } from '../services/cache';
import type { WorkDetail } from '../types/work';
import { cn, compactNumber } from '../lib/utils';

/**
 * Visualização de obra baixada: mesma linguagem da tela de obra, mas com a
 * capa/ícone centralizada horizontalmente e sem ações de rede.
 */
export function OfflineWorkPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const pathname = useLocation().pathname;
  // Barra de ação só quando os botões principais saem do campo de visão.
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
  const offlineMap = useWorkStore((s) => s.offline);
  const history = useWorkStore((s) => s.history);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const titleRef = useRef<HTMLDivElement>(null);
  const entry = id ? offlineMap[id] : undefined;

  // Removeu todos os capítulos (ou a obra inteira) com a tela aberta? Ela fecha
  // sozinha, voltando para onde a pessoa estava.
  const hadEntry = useRef(Boolean(entry));
  useEffect(() => {
    if (entry) hadEntry.current = true;
  }, [entry]);
  useLayoutEffect(() => {
    if (entry || !hadEntry.current) return;
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate('/library', { replace: true });
  }, [entry, navigate]);

  // Metadados ricos (se a obra também estiver em cache); senão fica o essencial.
  const detail = useMemo<WorkDetail | null>(() => {
    if (!id) return null;
    try {
      return cache.getWork(id) as WorkDetail | null;
    } catch {
      return null;
    }
  }, [id]);

  if (!entry) {
    return (
      <CollapsingPage title={t('offline.title')}>
        <EmptyState
          icon={<WifiOff size={40} />}
          message={t('library.empty_offline')}
          actionLabel={t('common.back')}
          onAction={() => navigate(-1)}
        />
      </CollapsingPage>
    );
  }

  const progress = history.find((h) => h.workId === entry.id);
  const rating = ratingStyle(entry.rating ?? detail?.rating ?? 'Not Rated');
  const symbols = entry.symbols ?? detail?.symbols;
  const chapters = entry.chapterIds;
  // Número real do capítulo na obra: baixar só o 1 e o 3 mostra 1 e 3, não
  // uma sequência 1, 2. Cai no índice do cache e, por último, na posição.
  const numberFor = (chapterId: string, index: number): number =>
    entry.chapterNumbers?.[chapterId]
    ?? detail?.chapters.find((c) => c.id === chapterId)?.index
    ?? index + 1;
  const lastNumber = progress
    ? numberFor(progress.lastChapterId, chapters.indexOf(progress.lastChapterId)) || progress.chapterNumber || 0
    : 0;
  const titleFor = (chapterId: string, index: number): string =>
    entry.chapterTitles?.[chapterId] || detail?.chapters.find((c) => c.id === chapterId)?.title || `${t('library.chapter')} ${numberFor(chapterId, index)}`;
  const percentFor = (chapterId: string, index: number): number => {
    const stored = progress?.chapterProgress?.[chapterId];
    if (typeof stored === 'number') return Math.max(0, Math.min(100, stored));
    if (progress?.lastChapterId === chapterId) return Math.max(0, Math.min(100, progress.progressPercent));
    if (lastNumber > 0 && numberFor(chapterId, index) < lastNumber) return 100;
    return 0;
  };
  const readChapter = () => navigate(
    progress
      ? `/chapter/${progress.lastChapterId}?workId=${entry.id}`
      : `/chapter/${chapters[0]}?workId=${entry.id}`,
  );
  const readLabel = progress
    ? (lastNumber > 0
        ? `${t('library.chapter_short')} ${compactNumber(lastNumber)}`
        : t('work.continue'))
    : t('work.start');
  const barActions = [
    {
      id: 'read',
      path: pathname,
      label: readLabel,
      shortLabel: readLabel,
      // Continuando numa obra com vários capítulos, mostra o número do
      // capítulo atual no lugar do ícone de play.
      icon: progress ? (
        <ProgressRing
          value={progress.progressPercent}
          size={20}
          stroke={2}
          trackClassName="stroke-current opacity-30"
          indicatorClassName="stroke-current"
        >
          {chapters.length > 1 && lastNumber > 0 ? (
            <span className="text-[10px] font-bold leading-none tabular-nums">{compactNumber(lastNumber)}</span>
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
      id: 'delete',
      path: pathname,
      label: t('offline.delete'),
      shortLabel: t('offline.delete'),
      icon: <Trash2 size={18} />,
      destructive: true,
      onPress: () => setDeleteOpen(true),
    },
  ];
  const barVersion = `${readLabel}|${chapters.length}|${lastNumber}`;

  return (
    <>
      {/* O header fica dentro do bloco com min-height: assim a altura dele já
          conta no conteúdo e a rolagem mínima é exatamente o necessário para
          cobrir título + autor (sem sobra de rolagem vazia). */}
      <div style={{ minHeight: 'calc(100% + var(--work-topbar-collapse, 96px))' }}>
        <WorkTopBar title={entry.title} titleRef={titleRef} />
      {/* Só o ícone fica centralizado; título e autor seguem o padrão da obra. */}
      <section className="border-b border-border/50 bg-muted/55">
        <div className="content-col px-4 pb-14 pt-3">
          <div ref={titleRef}>
            <h1 className="line-clamp-2 text-[28px] font-bold leading-[1.12] tracking-tight">{entry.title}</h1>
            <p className="mt-1.5 truncate text-[13px] text-muted-foreground">
              {t('common.by')} {entry.author}
            </p>
          </div>
        </div>
      </section>

      <div className="content-col px-4 pb-[calc(var(--nav-bottom-space)+1rem)]">
        <div className="relative z-10 -mt-8 flex items-stretch gap-3">
          <div className="flex shrink-0 items-center justify-center rounded-[24px] border border-border bg-card p-2.5 shadow-lg">
            {symbols ? (
              <WorkSymbols symbols={symbols} size={50} radius={14} />
            ) : (
              <span
                aria-label={entry.rating ?? detail?.rating ?? 'Not Rated'}
                className="flex h-[50px] w-[50px] items-center justify-center rounded-[14px] text-2xl font-black text-white"
                style={{ backgroundColor: rating.bg }}
              >
                {rating.short}
              </span>
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-4 pt-8">
            <div className="flex min-w-0 flex-nowrap items-center justify-start gap-3 overflow-hidden px-1 text-[12px] text-muted-foreground">
              <span className="inline-flex items-center gap-1 font-bold">
                <Download size={13} /> {compactNumber(chapters.length)}
              </span>
              <span className="inline-flex items-center gap-1 font-bold">
                <Calendar size={13} />
                {new Date(entry.downloadedAt).toLocaleDateString()}
              </span>
            </div>
            <div ref={mainActionsRef} className="flex items-center gap-2">
              <Button size="lg" className="flex-1 gap-2" onClick={readChapter}>
                {/* Com progresso, o play fica dentro de um anel na cor do texto do
                    botão; sem progresso, só o ícone. */}
                {progress ? (
                  <ProgressRing
                    value={progress.progressPercent}
                    size={26}
                    stroke={2}
                    trackClassName="stroke-current opacity-30"
                    indicatorClassName="stroke-current"
                  >
                    {chapters.length > 1 && lastNumber > 0 ? (
                      <span className="text-[11px] font-bold leading-none tabular-nums">{compactNumber(lastNumber)}</span>
                    ) : (
                      <Play size={14} className="size-3.5" />
                    )}
                  </ProgressRing>
                ) : (
                  <Play />
                )}
                <span className="min-w-0 truncate">{readLabel}</span>
              </Button>
              <Button
                variant="destructive"
                size="icon"
                className="size-10 shrink-0"
                aria-label={t('offline.delete')}
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 size={18} />
              </Button>
            </div>
          </div>
        </div>

        <section className="mt-5">
          <p className="mb-1 text-[13px] font-bold text-muted-foreground">
            {t('work.chapters')} ({chapters.length})
          </p>
          <div className="overflow-hidden rounded-3xl bg-card shadow-sm ring-1 ring-foreground/5 dark:ring-foreground/10">
            {chapters.map((chapterId, i) => {
              const pct = percentFor(chapterId, i);
              const opened = progress?.chapterProgress?.[chapterId] != null || progress?.lastChapterId === chapterId;
              const isLastRead = progress?.lastChapterId === chapterId;
              const read = pct >= 100;
              return (
                <Button
                  key={chapterId}
                  asChild
                  variant="ghost"
                  className="flex h-auto w-full items-center justify-start gap-3 whitespace-normal rounded-none border-b border-border/60 px-4 py-3 text-left last:border-0 hover:bg-muted/60"
                >
                  <Link to={`/chapter/${chapterId}?workId=${entry.id}`}>
                    {/* Anel de progresso em volta do número do capítulo, com a
                        porcentagem logo abaixo da bolinha. Só mostra quando o
                        capítulo já foi aberto alguma vez. */}
                    <span className="flex shrink-0 flex-col items-center gap-1">
                      <ProgressRing value={opened ? pct : 0} size={42} stroke={3}>
                        <span
                          className={cn(
                            'flex h-8 w-8 items-center justify-center rounded-full bg-muted text-[13px] font-bold',
                            isLastRead && 'bg-foreground text-background',
                          )}
                        >
                          {numberFor(chapterId, i)}
                        </span>
                      </ProgressRing>
                      {opened && (
                        <span className="text-[10px] font-bold leading-none tabular-nums text-muted-foreground">
                          {Math.round(pct)}%
                        </span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn('block truncate text-sm', read ? 'text-muted-foreground' : 'font-bold')}>
                        {titleFor(chapterId, i)}
                      </span>
                    </span>
                    {read ? <Check size={18} className="shrink-0 text-muted-foreground" /> : <ChevronRight size={18} className="shrink-0 text-muted-foreground" />}
                  </Link>
                </Button>
              );
            })}
          </div>
        </section>

      </div>

      </div>

      <DeleteOfflineDialog open={deleteOpen} entry={entry} onOpenChange={setDeleteOpen} />
      <BottomActionsBridge show={barShown} items={barActions} version={barVersion} />
    </>
  );
}
