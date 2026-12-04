/**
 * Rampa de blur para as transições de navegação.
 *
 * Passos de 2px na rampa faziam o desfoque entrar de repente; passos de
 * 0,25px davam a rampa mais suave possível, mas o preço é alto: qualquer
 * mudança no raio obriga o navegador a refazer o desfoque da superfície
 * inteira (tela cheia) naquele frame. Em passos de 0,5px o valor passa a
 * repetir entre frames, reaproveitando o desfoque já calculado, e a diferença
 * visual entre um degrau e outro continua imperceptível (0,5px de raio no
 * máximo de 4 a 6px). Por isso a rampa fica em 0,5px — é o meio-termo que
 * corta pela metade o número de desfoques por gesto sem mudar o visual.
 */
export function blurFilter(distance: number, max: number): string {
  const d = distance <= 0 ? 0 : distance >= 1 ? 1 : distance;
  const px = Math.round(d * max * 2) / 2;
  return px >= 0.5 ? `blur(${px}px)` : '';
}
