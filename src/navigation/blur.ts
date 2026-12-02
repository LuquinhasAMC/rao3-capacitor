/**
 * Rampa contínua de blur para as transições de navegação.
 *
 * Antes o raio era escrito em degraus de 2px (0 → 2 → 4), o que fazia o
 * desfoque entrar e sair de repente. Agora o raio acompanha o deslocamento em
 * passos de 0,25px: fino o bastante para a transição não ter saltos visíveis e
 * grosso o bastante para não escrever um valor novo a cada micro-movimento do
 * dedo (nenhum frame repete o mesmo valor, então o custo é o mesmo de antes).
 */
export function blurFilter(distance: number, max: number): string {
  const d = distance <= 0 ? 0 : distance >= 1 ? 1 : distance;
  const px = Math.round(d * max * 4) / 4;
  return px >= 0.25 ? `blur(${px}px)` : '';
}
