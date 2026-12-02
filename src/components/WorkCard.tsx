import { memo } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Star, Eye, FileText, BookOpen } from 'lucide-react';
import { Progress } from './ui/progress';
import { WorkSymbols } from './WorkSymbols';
import type { Work } from '../types/work';
import { formatCount } from '../utils/format';
import { useSettingsStore } from '../store/useSettingsStore';

// Letra de rating com as cores amostradas do próprio sprite do AO3.
const RATING_STYLE: Record<string, { short: string; bg: string }> = {
  General: { short: 'G', bg: '#78a700' },
  Teen: { short: 'T', bg: '#e6d200' },
  Mature: { short: 'M', bg: '#e67300' },
  Explicit: { short: 'E', bg: '#990000' },
  'Not Rated': { short: 'NR', bg: '#8a8a8a' },
};

export function ratingStyle(rating: string): { short: string; bg: string } {
  return RATING_STYLE[rating] ?? RATING_STYLE['Not Rated'];
}

function Stat({ icon, value }: { icon: React.ReactNode; value: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      {icon}<span>{value}</span>
    </span>
  );
}

// Pódio: ouro, prata, bronze e cinza. As cores vêm do tema para o número
// vazado continuar legível tanto no fundo claro quanto no escuro.
const RANK_TONE: Record<number, { stroke: string; pill: string; ink: string }> = {
  1: { stroke: 'var(--rank-gold)', pill: 'var(--rank-gold-pill)', ink: 'var(--rank-gold-ink)' },
  2: { stroke: 'var(--rank-silver)', pill: 'var(--rank-silver-pill)', ink: 'var(--rank-silver-ink)' },
  3: { stroke: 'var(--rank-bronze)', pill: 'var(--rank-bronze-pill)', ink: 'var(--rank-bronze-ink)' },
};

const RANK_FALLBACK = {
  stroke: 'var(--rank-gray)',
  pill: 'var(--rank-gray-pill)',
  ink: 'var(--rank-gray-ink)',
};

function rankTone(rank: number): { stroke: string; pill: string; ink: string } {
  return RANK_TONE[rank] ?? RANK_FALLBACK;
}

// O card começa a 64px (pt-16). Todos os números mostram a mesma fração
// visível; os menores descem para o corte não variar com a quantidade de
// dígitos (o 10 ficava quase inteiro e o 9 perdia o miolo).
const CARD_TOP = 64;
const VISIBLE_FRACTION = 0.66;

function rankMetrics(rank: number): { size: number; top: number; kudosLeft: number; kudosTop: number } {
  const size = rank < 10 ? 96 : rank < 100 ? 68 : 50;
  const top = Math.max(0, CARD_TOP - size * VISIBLE_FRACTION);
  const visibleHeight = CARD_TOP - top;
  return {
    size,
    top,
    // Mais afastado dos dígitos, inclusive nos números menores.
    kudosLeft: rank < 10 ? 92 : rank < 100 ? 124 : 152,
    // Centro vertical da parte visível do número (pílula h-6 = 24px).
    // O leve -4 compensa a inclinação do número, que desloca o centro
    // visual do recorte para baixo em relação à caixa sem rotação.
    kudosTop: top + visibleHeight / 2 - 16,
  };
}

/**
 * Número grande atrás do card: só a parte de cima aparece, levemente
 * inclinada para a esquerda. O resto fica sob o card (largura total).
 */
function RankNumber({ rank }: { rank: number }) {
  const { size, top } = rankMetrics(rank);
  const tone = rankTone(rank);
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute left-2 z-0 select-none font-black leading-none tabular-nums"
      style={{
        top,
        fontSize: size,
        // Preenchimento igual ao fundo do app + contorno pintado POR BAIXO
        // (paint-order): só a metade externa do traço aparece.
        color: 'var(--background)',
        WebkitTextStroke: `${Math.round(size / 22)}px ${tone.stroke}`,
        paintOrder: 'stroke fill',
        transform: 'rotate(-7deg)',
        transformOrigin: 'top left',
        // Degradê mais aparente no corte inferior do número.
        WebkitMaskImage: 'linear-gradient(to bottom, #000 32%, transparent 84%)',
        maskImage: 'linear-gradient(to bottom, #000 32%, transparent 84%)',
      }}
    >
      {rank}
    </span>
  );
}

/** Kudos fora do card, ao lado do número: pílula com degradê transparente na direita. */
function RankKudos({ rank, kudos }: { rank: number; kudos: number }) {
  const tone = rankTone(rank);
  const { kudosLeft, kudosTop } = rankMetrics(rank);
  return (
    <span
      className="absolute z-20 inline-flex h-6 max-w-[calc(100%-6rem)] items-center gap-1 rounded-l-full rounded-r-none py-0 pl-2.5 pr-12 text-[11px] font-bold leading-none"
      style={{
        left: kudosLeft,
        top: kudosTop,
        backgroundImage: `linear-gradient(to right, ${tone.pill} 0%, ${tone.pill} 58%, transparent 100%)`,
        color: tone.ink,
      }}
    >
      <Star size={11} fill="currentColor" strokeWidth={2} />
      <span className="tabular-nums">{formatCount(kudos)}</span>
    </span>
  );
}

function WorkCardInner({ work, progress, rank }: { work: Work; progress?: number; rank?: number }) {
  const { t } = useTranslation();
  const explicitDisplay = useSettingsStore((s) => s.explicitDisplay);
  if (work.rating === 'Explicit' && explicitDisplay === 'hide') return null;
  const blurred = work.rating === 'Explicit' && explicitDisplay === 'blur';
  // Card do ranking: simplificado (título em 1 linha e autor).
  const compact = rank !== undefined;
  const card = (
    <Link
      to={`/work/${work.id}`}
      className="relative block rounded-3xl bg-card py-3.5 pl-4 pr-11 shadow-sm ring-1 ring-foreground/5 transition-colors active:bg-muted/60 dark:ring-foreground/10"
    >
      {blurred && (
        <span className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center" aria-hidden>
          <span className="rounded-full bg-foreground px-2.5 py-1 text-xs font-black text-background">18+</span>
        </span>
      )}
      <span className={`flex gap-3 ${compact ? 'items-center' : ''} ${blurred ? 'select-none blur-[2px]' : ''}`}>
        <WorkSymbols symbols={work.symbols} className={compact ? 'shrink-0' : 'mt-0.5 shrink-0'} />
        <div className="min-w-0 flex-1">
          <h3 className={compact ? 'truncate text-[15px] font-bold' : 'line-clamp-2 text-[15px] font-bold leading-snug'}>{work.title}</h3>
          {compact ? (
            <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
              {t('common.by')} {work.author}
            </p>
          ) : (
            <>
              <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
                {t('common.by')} {work.author}
              </p>
              {work.fandoms[0] && (
                <p className="mt-1 truncate text-xs font-medium text-muted-foreground/90">{work.fandoms[0]}</p>
              )}
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <Stat icon={<Star size={13} />} value={formatCount(work.stats.kudos)} />
                <Stat icon={<Eye size={13} />} value={formatCount(work.stats.hits)} />
                <Stat icon={<FileText size={13} />} value={formatCount(work.stats.words)} />
                <Stat icon={<BookOpen size={13} />} value={work.stats.chapters || '?'} />
              </div>
              {typeof progress === 'number' && <Progress value={progress} className="mt-2.5 h-1" />}
            </>
          )}
        </div>
      </span>
    </Link>
  );
  if (rank === undefined) return card;
  // Ranking: número atrás do card (parte de cima à mostra) + kudos ao lado.
  return (
    <div className="relative w-full pt-16">
      <RankNumber rank={rank} />
      <RankKudos rank={rank} kudos={work.stats.kudos} />
      <div className="relative z-10">{card}</div>
    </div>
  );
}
export const WorkCard = memo(WorkCardInner);
