/**
 * Curvas de aceleração no estilo do easing de keyframe de um editor de vídeo:
 * a animação parte devagar, ganha velocidade no meio e assenta no fim, em vez
 * de começar na velocidade máxima (que é o que faz o movimento parecer seco).
 */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const bezier = (a: number, b: number, t: number): number => {
    const u = 1 - t;
    return 3 * u * u * t * a + 3 * u * t * t * b + t * t * t;
  };
  // Resolve x(t) = x por bisseção (monotônica em 0..1 para curvas válidas).
  const solveX = (x: number): number => {
    let lo = 0;
    let hi = 1;
    let t = x;
    for (let i = 0; i < 12; i += 1) {
      const cx = bezier(x1, x2, t);
      if (Math.abs(cx - x) < 1e-4) return t;
      if (cx < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return t;
  };
  return (t) => (t <= 0 ? 0 : t >= 1 ? 1 : bezier(y1, y2, solveX(t)));
}

/** Entrada/saída de telas e troca de abas (Material "emphasized"). */
export const EASE_EMPHASIZED = cubicBezier(0.2, 0, 0, 1);

/** Barras, pílula de voltar e recolhimento da barra inferior. */
export const EASE_SOFT = cubicBezier(0.4, 0, 0.2, 1);
