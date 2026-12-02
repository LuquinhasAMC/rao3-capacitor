interface ProgressRingProps {
  value: number;
  size?: number;
  stroke?: number;
  className?: string;
  children?: React.ReactNode;
  /** Esconde só o anel (o conteúdo central continua visível). */
  hideTrack?: boolean;
}

/** Anel de progresso circular (topBar da leitura, card de continuar lendo). */
export function ProgressRing({ value, size = 56, stroke = 5, className, children, hideTrack }: ProgressRingProps) {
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
      <svg
        width={size}
        height={size}
        className={`-rotate-90 transition-opacity duration-200 ${hideTrack ? 'opacity-0' : ''}`}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className="stroke-border"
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
          className="stroke-primary"
          style={{ transition: 'stroke-dashoffset 0.25s ease-out' }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center">{children}</span>
    </span>
  );
}
