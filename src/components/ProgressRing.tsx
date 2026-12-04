interface ProgressRingProps {
  value: number;
  size?: number;
  stroke?: number;
  className?: string;
  children?: React.ReactNode;
  /** Esconde só o anel (o conteúdo central continua visível). */
  hideTrack?: boolean;
  /** Classes das cores dos traços (por padrão: borda na trilha e primária no indicador). */
  trackClassName?: string;
  indicatorClassName?: string;
}

/** Anel de progresso circular (topBar da leitura, card de continuar lendo). */
export function ProgressRing({
  value,
  size = 56,
  stroke = 5,
  className,
  children,
  hideTrack,
  trackClassName = 'stroke-border',
  indicatorClassName = 'stroke-primary',
}: ProgressRingProps) {
  const r = Math.max(1, (size - stroke) / 2);
  const c = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center ${className ?? ''}`}
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      {/* `size-full` (além dos atributos width/height) impede que o
          `[&_svg:not([class*='size-'])]:size-4` do Button encolha o anel para
          16px quando ele aparece dentro de um botão, como nas linhas de
          capítulo. */}
      <svg
        width={size}
        height={size}
        className={`size-full -rotate-90 transition-opacity duration-200 ${hideTrack ? 'opacity-0' : ''}`}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className={trackClassName}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (clamped / 100) * c}
          className={indicatorClassName}
          style={{ transition: 'stroke-dashoffset 0.25s ease-out' }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center">{children}</span>
    </span>
  );
}
