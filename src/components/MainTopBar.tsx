import { useScreenScrolled } from '../navigation/screen-scroll';
import { cn } from '../lib/utils';

export function MainTopBar({ title, right }: { title: string; right?: React.ReactNode }) {
  const scrolled = useScreenScrolled(4);

  return (
    <header
      className={cn(
        'sticky top-0 z-30 bg-background/80 backdrop-blur-xl backdrop-saturate-150 transition-colors',
        scrolled ? 'border-b border-border' : 'border-b border-transparent',
      )}
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="bar-col flex h-14 items-center justify-between gap-2 px-4">
        <h1 className="min-w-0 flex-1 truncate text-[17px] font-bold">{title}</h1>
        {right && <div className="flex shrink-0 items-center gap-1">{right}</div>}
      </div>
    </header>
  );
}
