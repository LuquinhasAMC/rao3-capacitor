import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import { Button } from './ui/button';
import { cn } from '../lib/utils';
import { useScreenScrolled } from '../navigation/screen-scroll';

export function SubHeader({ title, right }: { title: string; right?: React.ReactNode }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const scrolled = useScreenScrolled(4);

  return (
    <header
      className={cn(
        'sticky top-0 z-30 bg-background/80 backdrop-blur-xl backdrop-saturate-150 transition-colors',
        scrolled ? 'border-b border-border' : 'border-b border-transparent',
      )}
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="bar-col flex h-14 items-center gap-1 px-2">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label={t('common.back')}>
          <ArrowLeft size={22} />
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-[17px] font-bold">{title}</h1>
        {right && <div className="flex shrink-0 items-center gap-1">{right}</div>}
      </div>
    </header>
  );
}
