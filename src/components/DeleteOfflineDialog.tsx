import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Trash2 } from 'lucide-react';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { cn } from '../lib/utils';
import { useWorkStore } from '../store/useWorkStore';
import type { OfflineWork } from '../types/work';

/**
 * Exclusão de download: escolhe capítulos para apagar do dispositivo ou apaga
 * a obra inteira. Usado pela tela da obra baixada e pela lista da aba Offline.
 */
export function DeleteOfflineDialog({
  open,
  entry,
  onOpenChange,
}: {
  open: boolean;
  entry: OfflineWork | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const removeOfflineChapters = useWorkStore((s) => s.removeOfflineChapters);
  const [picked, setPicked] = useState<string[]>([]);

  const chapterIds = entry?.chapterIds ?? [];
  const numberFor = (chapterId: string, index: number): number =>
    entry?.chapterNumbers?.[chapterId] ?? index + 1;
  const titleFor = (chapterId: string, index: number): string =>
    entry?.chapterTitles?.[chapterId] || t('work.chapter_fallback', { n: numberFor(chapterId, index) });
  const allPicked = chapterIds.length > 0 && picked.length === chapterIds.length;

  const close = () => {
    setPicked([]);
    onOpenChange(false);
  };

  const toggle = (chapterId: string) => {
    setPicked((cur) => (cur.includes(chapterId) ? cur.filter((x) => x !== chapterId) : [...cur, chapterId]));
  };

  return (
    <Dialog
      open={open && entry !== null}
      onOpenChange={(next) => {
        if (!next) close();
        else onOpenChange(true);
      }}
    >
      <DialogContent className="max-h-[85dvh]">
        <DialogHeader>
          <DialogTitle className="text-base font-bold">{t('offline.delete_title')}</DialogTitle>
        </DialogHeader>

        <div className="-mt-2 flex items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-xs font-bold">
            <Checkbox
              checked={allPicked ? true : picked.length > 0 ? 'indeterminate' : false}
              onCheckedChange={(v) => setPicked(v === true ? chapterIds : [])}
              aria-label={t('work.download_select_all')}
            />
            <span>{t('work.download_select_all')}</span>
          </label>
          <Button
            variant="destructive"
            size="sm"
            className="h-9 gap-1.5 px-3"
            disabled={picked.length === 0}
            aria-label={t('offline.delete_action', { n: picked.length })}
            onClick={() => {
              if (entry) removeOfflineChapters(entry.id, picked);
              close();
            }}
          >
            <Trash2 size={16} />
            <span className="tabular-nums">{picked.length}</span>
          </Button>
        </div>

        <div className="-mx-2 max-h-[45dvh] overflow-y-auto overscroll-contain px-2">
          {chapterIds.map((chapterId, i) => {
            const active = picked.includes(chapterId);
            return (
              <button
                key={chapterId}
                type="button"
                aria-pressed={active}
                onClick={() => toggle(chapterId)}
                className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-muted/60"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-[13px] font-bold">
                  {numberFor(chapterId, i)}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-bold">
                  {titleFor(chapterId, i)}
                </span>
                <span
                  className={cn(
                    'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
                    active ? 'border-destructive bg-destructive text-white' : 'border-border',
                  )}
                >
                  {active && <Check size={13} strokeWidth={3} />}
                </span>
              </button>
            );
          })}
        </div>

        <DialogFooter>
          <Button variant="outline" className="w-full" onClick={close}>
            {t('common.cancel')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
