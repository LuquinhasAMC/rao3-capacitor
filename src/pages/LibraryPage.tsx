import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Bookmark, Clock, Download, ChevronRight, Trash2 } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../components/ui/tabs';
import { Button } from '../components/ui/button';
import { ProgressRing } from '../components/ProgressRing';
import { WorkCard } from '../components/WorkCard';
import { EmptyState } from '../components/States';
import { MainTopBar } from '../components/MainTopBar';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DeleteOfflineDialog } from '../components/DeleteOfflineDialog';
import { cn } from '../lib/utils';
import { useWorkStore } from '../store/useWorkStore';

export function LibraryPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState('saved');
  const favorites = useWorkStore((s) => s.favorites);
  const favoriteWorks = useWorkStore((s) => s.favoriteWorks);
  const history = useWorkStore((s) => s.history);
  const removeFav = useWorkStore((s) => s.removeFromFavorites);
  const clearHistory = useWorkStore((s) => s.clearHistory);
  const offlineMap = useWorkStore((s) => s.offline);
  const offlineList = Object.values(offlineMap).sort((a, b) => b.downloadedAt.localeCompare(a.downloadedAt));
  const [pendingUnfav, setPendingUnfav] = useState<string | null>(null);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [pendingUnoffline, setPendingUnoffline] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const favList = favorites.map((id) => favoriteWorks[id]).filter((x): x is NonNullable<typeof x> => Boolean(x));
  const current = history[0];
  const currentWork = current ? favoriteWorks[current.workId] : undefined;

  return (
    <Tabs value={tab} onValueChange={setTab}>
      <MainTopBar
        title={t('library.title')}
        right={
          <TabsList className="w-auto">
            <TabsTrigger value="saved" aria-label={t('library.saved')} className="gap-0 px-2.5">
              <Bookmark size={18} />
              <span
                className={cn(
                  'overflow-hidden whitespace-nowrap text-xs font-bold transition-all duration-300 ease-out',
                  tab === 'saved' ? 'ml-1.5 max-w-[120px] translate-x-0 opacity-100' : 'ml-0 max-w-0 -translate-x-2 opacity-0',
                )}
              >
                {t('library.saved')}
              </span>
            </TabsTrigger>
            <TabsTrigger value="history" aria-label={t('library.history')} className="gap-0 px-2.5">
              <Clock size={18} />
              <span
                className={cn(
                  'overflow-hidden whitespace-nowrap text-xs font-bold transition-all duration-300 ease-out',
                  tab === 'history' ? 'ml-1.5 max-w-[120px] translate-x-0 opacity-100' : 'ml-0 max-w-0 -translate-x-2 opacity-0',
                )}
              >
                {t('library.history')}
              </span>
            </TabsTrigger>
            <TabsTrigger value="offline" aria-label={t('library.offline')} className="gap-0 px-2.5">
              <Download size={18} />
              <span
                className={cn(
                  'overflow-hidden whitespace-nowrap text-xs font-bold transition-all duration-300 ease-out',
                  tab === 'offline' ? 'ml-1.5 max-w-[120px] translate-x-0 opacity-100' : 'ml-0 max-w-0 -translate-x-2 opacity-0',
                )}
              >
                {t('library.offline')}
              </span>
            </TabsTrigger>
          </TabsList>
        }
      />
      <div className="content-col px-4 pb-[var(--nav-bottom-space)] pt-4">
        {current && (
          <Link
            to={`/chapter/${current.lastChapterId}?workId=${current.workId}`}
            className="mb-6 flex items-center gap-3 rounded-full bg-muted p-2 pr-3"
          >
            <ProgressRing value={current.progressPercent} size={48} stroke={5}>
              <span className="text-xs font-bold">{Math.round(current.progressPercent)}%</span>
            </ProgressRing>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-bold">
                {currentWork?.title ?? current.workTitle ?? current.workId}
              </span>
              <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                {[
                  current.chapterNumber !== undefined ? `${t('library.chapter')} ${current.chapterNumber}` : null,
                  new Date(current.lastReadAt).toLocaleDateString(),
                ].filter(Boolean).join(' • ')}
              </span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-muted-foreground" />
          </Link>
        )}

        <TabsContent value="saved" className="mt-1 space-y-2.5">
          {favList.length === 0
            ? <EmptyState icon={<Bookmark size={40} />} message={t('library.empty_saved')} />
            : favList.map((item) => (
              <div key={item.id} className="relative">
                <WorkCard work={item} progress={undefined} />
                <button onClick={() => setPendingUnfav(item.id)} className="absolute right-3 top-3 z-20 p-1 text-muted-foreground" aria-label={t('common.remove')}>
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
        </TabsContent>
        <TabsContent value="history" className="mt-1">
          {history.length === 0
            ? <EmptyState icon={<Clock size={40} />} message={t('library.empty_history')} />
            : (
              <>
                {history.map((h) => (
                  <Link key={h.workId} to={`/chapter/${h.lastChapterId}?workId=${h.workId}`} className="flex items-center justify-between gap-2 border-b py-3">
                    <div className="min-w-0">
                      <p className="truncate font-bold">{h.workTitle ?? favoriteWorks[h.workId]?.title ?? h.workId}</p>
                      <p className="text-xs text-muted-foreground">
                        {[
                          h.chapterNumber !== undefined ? `${t('library.chapter')} ${h.chapterNumber}` : null,
                          `${Math.round(h.progressPercent)}%`,
                          new Date(h.lastReadAt).toLocaleDateString(),
                        ].filter(Boolean).join(' • ')}
                      </p>
                    </div>
                    <ChevronRight size={18} className="shrink-0 text-muted-foreground" />
                  </Link>
                ))}
                <Button variant="ghost" className="mt-2 w-full" onClick={() => setConfirmClearHistory(true)}>{t('library.clear_history')}</Button>
              </>
            )}
        </TabsContent>
        <TabsContent value="offline" className="mt-1 space-y-2.5">
          {offlineList.length === 0
            ? <EmptyState icon={<Download size={40} />} message={t('library.empty_offline')} />
            : offlineList.map((o) => (
              <div key={o.id} className="relative">
                <Link
                  to={`/offline/${o.id}`}
                  className="block rounded-3xl bg-card py-3.5 pl-4 pr-11 shadow-sm ring-1 ring-foreground/5 active:bg-muted/60 dark:ring-foreground/10"
                >
                  <p className="truncate text-[15px] font-bold">{o.title}</p>
                  <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
                    {t('common.by')} {o.author}
                  </p>
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                    <Download size={13} /> {t('offline.chapters_count', { n: o.nChapters })}
                    <span className="font-normal">• {new Date(o.downloadedAt).toLocaleDateString()}</span>
                  </p>
                </Link>
                <button
                  onClick={() => { setPendingUnoffline(o.id); setDeleteOpen(true); }}
                  className="absolute right-3 top-3 p-1 text-muted-foreground"
                  aria-label={t('offline.delete')}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
        </TabsContent>
      </div>
      <ConfirmDialog
        open={pendingUnfav !== null}
        title={t('common.confirm_title')}
        body={t('library.unfav_confirm')}
        confirmLabel={t('common.confirm')}
        onCancel={() => setPendingUnfav(null)}
        onConfirm={() => {
          if (pendingUnfav) removeFav(pendingUnfav);
          setPendingUnfav(null);
        }}
      />
      <ConfirmDialog
        open={confirmClearHistory}
        title={t('common.confirm_title')}
        body={t('library.clear_history_confirm')}
        confirmLabel={t('common.confirm')}
        onCancel={() => setConfirmClearHistory(false)}
        onConfirm={() => {
          clearHistory();
          setConfirmClearHistory(false);
        }}
      />
      <DeleteOfflineDialog
        open={deleteOpen && pendingUnoffline !== null}
        entry={pendingUnoffline ? offlineMap[pendingUnoffline] ?? null : null}
        onOpenChange={(next) => {
          setDeleteOpen(next);
          if (!next) setPendingUnoffline(null);
        }}
      />
    </Tabs>
  );
}
