import { Check, Ellipsis, Mars, Venus, type LucideIcon } from 'lucide-react';
import { cn } from '../lib/utils';
import { CATEGORY_CLASS_BY_VALUE, CATEGORY_COLOR_BY_VALUE } from '../constants/ao3';
import type { WorkSymbols as Symbols } from '../types/work';

/**
 * Quadradinhos de status das obras — flat, sem imagem. Como no AO3, a obra
 * tem SEMPRE 4 células:
 *   [rating] [categoria]
 *   [aviso]  [status]
 * Cada célula arredonda só o canto virado para fora, então as quatro juntas
 * formam um quadrado maior arredondado. Para mudar cores, letras, ícones,
 * raios ou vão, é só editar as constantes/mapas deste arquivo.
 */

const CELL = 25; // tamanho nativo de cada célula
const GAP = 2; // vão entre as células
const RADIUS_OUT = 8; // canto de fora no tamanho dos cards
const RADIUS_IN = 2; // demais cantos

/** O raio acompanha o tamanho para o ícone grande da obra não ficar quadrado. */
const outerRadius = (size: number): number => (size >= 40 ? Math.round(size * 0.4) : RADIUS_OUT);

const INK_DARK = '#ffffff';
const INK_LIGHT = '#3f3f46';

/** Conteúdo de uma célula: cor de fundo e símbolo (letra ou ícones). */
type Cell = { color?: string; text?: string; ink?: string; icons?: LucideIcon[] };

const BLANK: Cell = {}; // célula vazia (fundo do card + borda)

const RATING_CELLS: Record<string, Cell> = {
  'rating-general-audience': { color: '#78a700', text: 'G', ink: INK_DARK },
  'rating-teen': { color: '#e6d200', text: 'T', ink: INK_LIGHT },
  'rating-mature': { color: '#e67300', text: 'M', ink: INK_DARK },
  'rating-explicit': { color: '#990000', text: 'E', ink: INK_DARK },
};

const WARNING_CELLS: Record<string, Cell> = {
  'warning-yes': { color: '#990000', text: '!', ink: INK_DARK },
  'warning-choosenotto': { color: '#e67300', text: '!', ink: INK_DARK },
};

const STATUS_CELLS: Record<string, Cell> = {
  'complete-yes': { color: '#78a700', icons: [Check], ink: INK_DARK },
  'complete-no': { icons: [Ellipsis], ink: '#71717a' },
};

// Símbolo de cada categoria (as cores vêm do CATEGORY_COLOR_BY_VALUE).
// F/M mostra os dois símbolos juntos, como no ícone do AO3.
const CATEGORY_ICONS: Record<string, LucideIcon[] | undefined> = {
  'category-slash': [Mars],
  'category-femslash': [Venus],
  'category-het': [Mars, Venus],
};

const CATEGORY_CELLS: Record<string, Cell> = Object.fromEntries(
  Object.entries(CATEGORY_CLASS_BY_VALUE).map(([value, cls]) => {
    const icons = CATEGORY_ICONS[cls];
    return [cls, { color: CATEGORY_COLOR_BY_VALUE[value], icons, ink: INK_DARK }];
  }),
);

/** border-radius com o canto externo arredondado (ordem: TL TR BR BL). */
function corners(spec: { tl?: number; tr?: number; br?: number; bl?: number }): string {
  return [
    spec.tl ?? RADIUS_IN,
    spec.tr ?? RADIUS_IN,
    spec.br ?? RADIUS_IN,
    spec.bl ?? RADIUS_IN,
  ]
    .map((v) => `${v}px`)
    .join(' ');
}

const norm = (s: string): string => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** Aceita tanto lista já separada quanto texto com vírgulas (cache antigo). */
const splitList = (list: string[]): string[] =>
  list.flatMap((v) => v.split(',').map((p) => p.trim())).filter(Boolean);

function ratingCell(symbols: Symbols): Cell {
  const cls = symbols.ratingClass;
  if (cls && RATING_CELLS[cls]) return RATING_CELLS[cls]!;
  switch (norm(symbols.rating)) {
    case 'general audiences':
    case 'general audience':
    case 'general':
      return RATING_CELLS['rating-general-audience']!;
    case 'teen and up audiences':
    case 'teen and up audience':
    case 'teen':
      return RATING_CELLS['rating-teen']!;
    case 'mature':
      return RATING_CELLS['rating-mature']!;
    case 'explicit':
      return RATING_CELLS['rating-explicit']!;
    default:
      return BLANK;
  }
}

function warningCell(symbols: Symbols): Cell {
  const cls = symbols.warningClass;
  if (cls && WARNING_CELLS[cls]) return WARNING_CELLS[cls]!;
  const values = splitList(symbols.warnings).map(norm);
  if (values.some((v) => v.includes('not to use archive warnings'))) return WARNING_CELLS['warning-choosenotto']!;
  if (values.length > 0 && !values.every((v) => v === 'no archive warnings apply')) return WARNING_CELLS['warning-yes']!;
  return BLANK;
}

function categoryCell(symbols: Symbols, categories: string[]): Cell {
  const fromValue = CATEGORY_CLASS_BY_VALUE[norm(categories[0] ?? '')];
  const cls = fromValue ?? symbols.categoryClass;
  if (cls && CATEGORY_CELLS[cls]) return CATEGORY_CELLS[cls]!;
  return BLANK;
}

function statusCell(symbols: Symbols): Cell {
  const cls = symbols.completeClass;
  if (cls === 'complete-yes' || cls === 'complete-no') return STATUS_CELLS[cls]!;
  const value = norm(symbols.complete);
  if (value.includes('complete')) return STATUS_CELLS['complete-yes']!;
  if (value.includes('progress') || value === 'wip') return STATUS_CELLS['complete-no']!;
  return BLANK;
}

/** Célula flat: cor, símbolo e canto externo arredondado. */
function Tile({ cell, label, size, corner }: { cell: Cell; label: string; size: number; corner: string }) {
  const icons = cell.icons;
  const iconSize = (icons && icons.length > 1 ? 0.46 : 0.58) * size;
  return (
    <span
      role="img"
      aria-label={label}
      className="flex shrink-0 items-center justify-center overflow-hidden border border-border leading-none"
      style={{
        width: size,
        height: size,
        backgroundColor: cell.color,
        color: cell.ink,
        borderRadius: corner,
        fontSize: size * 0.46,
      }}
    >
      {icons ? (
        <span className="flex items-center justify-center font-normal">
          {icons.map((Icon, i) => (
            <Icon key={i} size={iconSize} strokeWidth={2.5} />
          ))}
        </span>
      ) : (
        <span className="font-black">{cell.text}</span>
      )}
    </span>
  );
}

/** Obras com mais de uma categoria: quadradinhos menores, só cor. */
function CategoryChips({ categories, label, size, outer }: { categories: string[]; label: string; size: number; outer: number }) {
  const colors = categories.slice(0, 4).map((c) => CATEGORY_COLOR_BY_VALUE[norm(c)] ?? '#8a8a8a');
  while (colors.length < 4) colors.push('#ffffff');
  return (
    <span
      role="img"
      aria-label={label}
      className="grid shrink-0 grid-cols-2 gap-px overflow-hidden border border-border"
      style={{ width: size, height: size, borderRadius: corners({ tr: outer }) }}
    >
      {colors.map((color, i) => (
        <span key={i} style={{ backgroundColor: color }} />
      ))}
    </span>
  );
}

export function WorkSymbols({
  symbols,
  size = CELL,
  radius,
  className,
}: {
  symbols: Symbols;
  size?: number;
  /** Raio externo do bloco. Use o raio interno do contêiner (outer - padding). */
  radius?: number;
  className?: string;
}) {
  const categories = splitList(symbols.categories);
  const warningsLabel = splitList(symbols.warnings).join(', ') || 'No Archive Warnings Apply';
  const outer = radius ?? outerRadius(size);
  // Linhas/colunas fixas: dentro de um flex (card) o bloco estica até a altura
  // do texto, e sem isso as duas linhas se dividem e abrem um vão gigante.
  return (
    <div
      className={cn('grid w-fit shrink-0 grid-cols-2 content-start', className)}
      style={{
        gap: GAP,
        gridTemplateColumns: `repeat(2, ${size}px)`,
        gridTemplateRows: `repeat(2, ${size}px)`,
      }}
    >
      <Tile cell={ratingCell(symbols)} label={symbols.rating || 'Not Rated'} size={size} corner={corners({ tl: outer })} />
      {categories.length > 1 ? (
        <CategoryChips categories={categories} label={categories.join(', ')} size={size} outer={outer} />
      ) : (
        <Tile cell={categoryCell(symbols, categories)} label={categories[0] ?? 'No category'} size={size} corner={corners({ tr: outer })} />
      )}
      <Tile cell={warningCell(symbols)} label={warningsLabel} size={size} corner={corners({ bl: outer })} />
      <Tile cell={statusCell(symbols)} label={symbols.complete || 'Work status unknown'} size={size} corner={corners({ br: outer })} />
    </div>
  );
}
