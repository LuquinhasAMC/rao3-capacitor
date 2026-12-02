import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from './ui/button';
import { cn } from '../lib/utils';
import { useReaderStore } from '../store/useReaderStore';
import { lightHaptic } from '../lib/haptics';

const BALL = 40;
/** Quanto do caminho precisa ser percorrido para a troca valer. */
const COMMIT = 0.72;
const SPRING = 'transform 260ms cubic-bezier(0.34, 1.42, 0.64, 1)';

type Side = 'start' | 'end';
type Orientation = 'horizontal' | 'vertical';

/**
 * Controle de capítulos do leitor.
 *
 * Em repouso mostra anterior / número / próximo — com os dois ícones sempre
 * visíveis. O arraste começa no próprio toque no número: a bolinha acompanha
 * o dedo dentro da área dos botões e o ícone do lado escolhido cresce e ganha
 * a cor primária conforme o arraste avança. Só no fim do gesto a troca vale.
 *
 * Os textos indicativos ficam FORA do trilho (acima na horizontal, à direita
 * na vertical) e têm z-index acima de tudo o que está no trilho.
 */
export function ChapterNavControl({
  number,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  orientation = 'horizontal',
}: {
  number?: number;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  orientation?: Orientation;
}) {
  const { t } = useTranslation();
  const inverted = useReaderStore((s) => s.swipeInverted);
  const vertical = orientation === 'vertical';
  const [dragging, setDragging] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const ballRef = useRef<HTMLDivElement>(null);
  const numberRef = useRef<HTMLSpanElement>(null);
  const startIconRef = useRef<SVGSVGElement>(null);
  const endIconRef = useRef<SVGSVGElement>(null);
  // Ícones que aparecem dentro da bolinha durante o arraste.
  const ballStartIconRef = useRef<SVGSVGElement>(null);
  const ballEndIconRef = useRef<SVGSVGElement>(null);
  const startLabelRef = useRef<HTMLSpanElement>(null);
  const endLabelRef = useRef<HTMLSpanElement>(null);
  const drag = useRef<{ pointerId: number; start: number; ratio: number } | null>(null);
  const detach = useRef<(() => void) | null>(null);
  const closeTimer = useRef(0);

  useEffect(
    () => () => {
      window.clearTimeout(closeTimer.current);
      detach.current?.();
    },
    [],
  );

  /**
   * Lado do gesto que leva ao próximo capítulo (o resto inverte).
   * Padrão: arrastar para a direita (ou para baixo, na barra lateral) avança;
   * a opção "inverter arraste de capítulo" troca os dois lados.
   */
  const forwardSide: Side = vertical ? 'start' : 'end';
  const targetFor = useCallback(
    (side: Side): 'prev' | 'next' => ((side === forwardSide) !== inverted ? 'next' : 'prev'),
    [forwardSide, inverted],
  );
  const available = useCallback(
    (side: Side) => (targetFor(side) === 'next' ? hasNext : hasPrev),
    [targetFor, hasNext, hasPrev],
  );

  const travel = useCallback((): number => {
    const track = trackRef.current;
    const size = vertical ? track?.clientHeight : track?.clientWidth;
    if (!size) return 38;
    return Math.max(20, size / 2 - BALL / 2 - 6);
  }, [vertical]);

  /** Escreve o estado visual do arraste sem re-renderizar. */
  const paint = useCallback(
    (ratio: number, animate = false) => {
      const abs = Math.min(1, Math.abs(ratio));
      const ball = ballRef.current;
      if (ball) {
        const distance = (ratio * travel()).toFixed(2);
        ball.style.transition = animate ? SPRING : 'none';
        ball.style.transform = vertical
          ? `translate3d(0, ${distance}px, 0) scale(${(1 + 0.1 * abs).toFixed(3)})`
          : `translate3d(${distance}px, 0, 0) scale(${(1 + 0.1 * abs).toFixed(3)})`;
      }
      // O número some devagar: a bolinha segue mostrando qual capítulo é.
      if (numberRef.current) {
        numberRef.current.style.opacity = `${Math.max(0, 1 - abs * 1.6).toFixed(3)}`;
      }
      const sideStrength = (side: Side) => {
        const s = side === 'start' ? -ratio : ratio;
        return Math.max(0, Math.min(1, s));
      };
      (
        [
          [startIconRef, 'start'],
          [endIconRef, 'end'],
        ] as Array<[React.RefObject<SVGSVGElement | null>, Side]>
      ).forEach(([ref, side]) => {
        const el = ref.current;
        if (!el) return;
        const s = sideStrength(side);
        const idle = Math.abs(ratio) < 0.02;
        el.style.transition = 'transform 120ms ease-out, opacity 120ms ease-out, color 120ms ease-out';
        el.style.opacity = idle ? '' : `${(0.4 + 0.6 * s).toFixed(3)}`;
        el.style.transform = idle
          ? ''
          : vertical
            ? `translate3d(0, ${(side === 'start' ? -1 : 1) * 4 * s}px, 0) scale(${(1 + 0.25 * s).toFixed(3)})`
            : `translate3d(${(side === 'start' ? -1 : 1) * 4 * s}px, 0, 0) scale(${(1 + 0.25 * s).toFixed(3)})`;
        el.style.color = s > 0.02 ? 'var(--primary)' : '';
      });
      // A bolinha mostra, no centro, o ícone do lado para onde está sendo
      // arrastada (e o número some no lugar dele).
      (
        [
          [ballStartIconRef, 'start'],
          [ballEndIconRef, 'end'],
        ] as Array<[React.RefObject<SVGSVGElement | null>, Side]>
      ).forEach(([ref, side]) => {
        const el = ref.current;
        if (!el) return;
        const s = sideStrength(side);
        el.style.opacity = `${s.toFixed(3)}`;
        el.style.transform = `scale(${(0.7 + 0.3 * s).toFixed(3)})`;
      });
      (
        [
          [startLabelRef, 'start'],
          [endLabelRef, 'end'],
        ] as Array<[React.RefObject<HTMLSpanElement | null>, Side]>
      ).forEach(([ref, side]) => {
        const el = ref.current;
        if (!el) return;
        const on = (ratio < -0.01 && side === 'start') || (ratio > 0.01 && side === 'end');
        el.style.opacity = on ? `${Math.min(1, abs * 2.1).toFixed(3)}` : '0';
        el.style.setProperty('--fill', on ? abs.toFixed(3) : '0');
      });
    },
    [travel, vertical],
  );

  /** Deslocamento válido: um lado sem capítulo não deixa a bolinha ir. */
  const ratioFor = useCallback(
    (delta: number): number => {
      const raw = Math.max(-1, Math.min(1, delta / travel()));
      const side: Side = raw < 0 ? 'start' : 'end';
      if (Math.abs(raw) > 0.02 && !available(side)) return 0;
      return raw;
    },
    [available, travel],
  );

  const stopListeners = () => {
    detach.current?.();
    detach.current = null;
  };

  const begin = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    stopListeners();
    const pointerId = e.pointerId;
    drag.current = { pointerId, start: vertical ? e.clientY : e.clientX, ratio: 0 };
    setDragging(true);
    paint(0);
    // Listeners na window: se o WebView recriar o nó do botão no meio do
    // gesto, o arraste continua em vez de travar aberto.
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId || !drag.current) return;
      const ratio = ratioFor((vertical ? ev.clientY : ev.clientX) - drag.current.start);
      drag.current.ratio = ratio;
      paint(ratio);
      ev.preventDefault();
    };
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      finish(true);
    };
    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      finish(false);
    };
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    detach.current = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
    // Evita que o toque vire clique/rolagem: o gesto é só do controle.
    e.preventDefault();
  };

  const finish = (commit: boolean) => {
    const d = drag.current;
    stopListeners();
    drag.current = null;
    if (commit && d && Math.abs(d.ratio) >= COMMIT) {
      const side: Side = d.ratio < 0 ? 'start' : 'end';
      if (available(side)) {
        const target = targetFor(side);
        void lightHaptic();
        window.clearTimeout(closeTimer.current);
        setDragging(false);
        paint(0);
        if (target === 'next') onNext();
        else onPrev();
        return;
      }
    }
    // Cancelado: a bolinha volta ao centro e o controle ao repouso.
    paint(0, true);
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => {
      setDragging(false);
      paint(0);
    }, 240);
  };

  const startText = targetFor('start') === 'next' ? t('chapter.next') : t('chapter.prev');
  const endText = targetFor('end') === 'next' ? t('chapter.next') : t('chapter.prev');
  const StartIcon = vertical ? ChevronUp : ChevronLeft;
  const EndIcon = vertical ? ChevronDown : ChevronRight;

  return (
    <span
      className={cn(
        'relative z-30 inline-flex shrink-0 items-center justify-center',
        vertical ? 'h-[128px] w-12' : 'h-12 w-[132px]',
      )}
    >
      <div
        ref={trackRef}
        data-no-screen-swipe
        className={cn(
          'absolute inset-0 flex touch-none items-center justify-between rounded-full transition-colors duration-150',
          vertical ? 'flex-col px-1 py-1.5' : 'flex-row px-1 py-1.5',
          dragging && 'border bg-card shadow-sm',
        )}
      >
        <Button
          variant="ghost"
          size="icon"
          onClick={onPrev}
          disabled={!hasPrev}
          aria-label={t('chapter.prev')}
          tabIndex={dragging ? -1 : 0}
          className="relative z-0 h-10 w-10 shrink-0 rounded-full text-muted-foreground hover:text-foreground"
        >
          <StartIcon ref={startIconRef} size={18} />
        </Button>

        <div
          ref={ballRef}
          role="slider"
          aria-label={t('chapter.swipe_hint')}
          aria-valuemin={1}
          aria-valuemax={number ?? 1}
          aria-valuenow={number ?? 1}
          onPointerDown={begin}
          className={cn(
            'absolute left-1/2 top-1/2 z-10 flex h-10 w-10 touch-none items-center justify-center rounded-full text-sm font-bold transition-colors',
            dragging ? 'bg-foreground text-background shadow-md' : 'hover:bg-muted active:bg-muted',
          )}
          style={{ marginLeft: -BALL / 2, marginTop: -BALL / 2 }}
        >
          <span ref={numberRef}>{number ?? ''}</span>
          <StartIcon
            ref={ballStartIconRef}
            size={20}
            aria-hidden
            className="pointer-events-none absolute inset-0 m-auto"
            style={{ opacity: 0 }}
          />
          <EndIcon
            ref={ballEndIconRef}
            size={20}
            aria-hidden
            className="pointer-events-none absolute inset-0 m-auto"
            style={{ opacity: 0 }}
          />
        </div>

        <Button
          variant="ghost"
          size="icon"
          onClick={onNext}
          disabled={!hasNext}
          aria-label={t('chapter.next')}
          tabIndex={dragging ? -1 : 0}
          className="relative z-0 h-10 w-10 shrink-0 rounded-full text-muted-foreground hover:text-foreground"
        >
          <EndIcon ref={endIconRef} size={18} />
        </Button>
      </div>

      {/* Rótulos fora do trilho: não cobrem os ícones laterais. */}
      <span
        ref={startLabelRef}
        aria-hidden
        className={cn(
          'pointer-events-none absolute z-30 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm',
          vertical ? 'left-full top-0 ml-2' : 'bottom-full left-0 mb-1.5',
        )}
        style={{
          opacity: 0,
          color: 'color-mix(in srgb, var(--primary-foreground) calc(var(--fill, 0) * 100%), var(--muted-foreground))',
          backgroundColor: 'color-mix(in srgb, var(--primary) calc(var(--fill, 0) * 100%), var(--card))',
        }}
      >
        {startText}
      </span>
      <span
        ref={endLabelRef}
        aria-hidden
        className={cn(
          'pointer-events-none absolute z-30 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm',
          vertical ? 'left-full bottom-0 ml-2' : 'bottom-full right-0 mb-1.5',
        )}
        style={{
          opacity: 0,
          color: 'color-mix(in srgb, var(--primary-foreground) calc(var(--fill, 0) * 100%), var(--muted-foreground))',
          backgroundColor: 'color-mix(in srgb, var(--primary) calc(var(--fill, 0) * 100%), var(--card))',
        }}
      >
        {endText}
      </span>
    </span>
  );
}
