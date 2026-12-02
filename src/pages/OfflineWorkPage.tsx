import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Calendar, Check, ChevronRight, Circle, Download, Play, Trash2, WifiOff } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Progress } from '../components/ui/progress';
import { Separator } from '../components/ui/separator';
import { CollapsingPage } from '../components/CollapsingPage';
import { WorkTopBar } from '../components/WorkTopBar';
import { EmptyState } from '../components/States';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { WorkSymbols } from '../components/WorkSymbols';
import { ratingStyle } from '../components/WorkCard';
import { useWorkStore } from '../store/useWorkStore';
import { cache } from '../services/cache';
import type { WorkDetail } from '../types/work';
import { cn } from '../lib/utils';

/**
 * Visualização de obra baixada: mesma linguagem da tela de obra, mas com a
 * capa/ícone centralizada horizontalmente e sem ações de rede.
 */
export function OfflineWorkPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const offlineMap = useWorkStore((s) => s.offline);
  const history = useWorkStore((s) => s.history);
  const removeOffline = useWorkStore((s) => s.removeOffline);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const titleRef = useRef<HTMLDivElement>(null);
  const entry = id ? offlineMap[id] : undefined;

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
  const lastIndex = progress
    ? chapters.indexOf(progress.lastChapterId) + 1 || progress.chapterNumber || 0
    : 0;
  const titleFor = (chapterId: string, index: number): string =>
    entry.chapterTitles?.[chapterId] || detail?.chapters.find((c) => c.id === chapterId)?.title || `${t('library.chapter')} ${index + 1}`;
  const percentFor = (chapterId: string, index: number): number => {
    const stored = progress?.chapterProgress?.[chapterId];
    if (typeof stored === 'number') return Math.max(0, Math.min(100, stored));
    if (progress?.lastChapterId === chapterId) return Math.max(0, Math.min(100, progress.progressPercent));
    if (lastIndex > 0 && index + 1 < lastIndex) return 100;
    return 0;
  };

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
        <div className="relative z-10 mx-auto -mt-8 w-fit rounded-[24px] border border-border bg-card p-2.5 shadow-lg">
          {symbols ? (
            <WorkSymbols symbols={symbols} size={50} radius={14} />
          ) : (
            <span
              aria-label={entry.rating ?? detail?.rating ?? 'Not Rated'}
              className="flex h-[102px] w-[102px] items-center justify-center rounded-[14px] text-4xl font-black text-white"
              style={{ backgroundColor: rating.bg }}
            >
              {rating.short}
            </span>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-start gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1 font-bold">
            <Download size={13} /> {t('offline.chapters_count', { n: chapters.length })}
          </span>
          <span className="inline-flex items-center gap-1">
            <Calendar size={13} />
            {new Date(entry.downloadedAt).toLocaleDateString()}
          </span>
        </div>

        {progress && progress.progressPercent > 0 && (
          <div className="mt-4 rounded-2xl bg-muted px-4 py-3">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-bold">
              <span>{t('library.read_percent', { p: Math.round(progress.progressPercent) })}</span>
              {progress.chapterNumber !== undefined && (
                <span className="text-muted-foreground">
                  {t('library.chapter')} {progress.chapterNumber}
                </span>
              )}
            </div>
            <Progress value={progress.progressPercent} className="h-1.5" />
          </div>
        )}

        <Button
          size="lg"
          className="mt-4 w-full"
          onClick={() =>
            navigate(
              progress
                ? `/chapter/${progress.lastChapterId}?workId=${entry.id}`
                : `/chapter/${chapters[0]}?workId=${entry.id}`,
            )
          }
        >
          <Play /> {progress ? t('work.continue') : t('work.start')}
        </Button>

        <section className="mt-5">
          <p className="mb-1 text-[13px] font-bold text-muted-foreground">
            {t('work.chapters')} ({chapters.length})
          </p>
          <div className="overflow-hidden rounded-3xl bg-card shadow-sm ring-1 ring-foreground/5 dark:ring-foreground/10">
            {chapters.map((chapterId, i) => {
              const pct = percentFor(chapterId, i);
              const isLastRead = progress?.lastChapterId === chapterId;
              const read = pct >= 100;
              return (
                <Button
                  key={chapterId}
                  asChild
                  variant="ghost"
                  className="h-auto w-full justify-start gap-3 whitespace-normal rounded-none border-b border-border/60 px-4 py-3 text-left last:border-0 hover:bg-muted/60"
                >
                  <Link to={`/chapter/${chapterId}?workId=${entry.id}`}>
                    <span
                      className={cn(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-[13px] font-bold',
                        isLastRead && 'bg-foreground text-background',
                      )}
                    >
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn('block truncate text-sm', read ? 'text-muted-foreground' : 'font-bold')}>
                        {titleFor(chapterId, i)}
                      </span>
                      <span className="mt-1.5 flex items-center gap-2">
                        <Progress value={pct} className="h-1 flex-1" />
                        <span className="w-8 shrink-0 text-right text-[10px] font-bold text-muted-foreground">{Math.round(pct)}%</span>
                        {isLastRead && (
                          <span className="shrink-0 rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary">
                            {t('work.last_read')}
                          </span>
                        )}
                      </span>
                    </span>
                    {read ? <Check size={18} className="shrink-0 text-muted-foreground" /> : <Circle size={12} className="shrink-0 text-muted-foreground" />}
                    <ChevronRight size={18} className="shrink-0 text-muted-foreground" />
                  </Link>
                </Button>
              );
            })}
          </div>
        </section>

        <Separator className="my-5" />
        <Button variant="outline" className="w-full text-destructive" onClick={() => setConfirmDelete(true)}>
          <Trash2 /> {t('offline.delete')}
        </Button>
      </div>

      </div>

      <ConfirmDialog
        open={confirmDelete}
        title={t('common.confirm_title')}
        body={t('library.unoffline_confirm')}
        confirmLabel={t('common.delete')}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          removeOffline(entry.id);
          setConfirmDelete(false);
          navigate(-1);
        }}
      />
    </>
  );
}
