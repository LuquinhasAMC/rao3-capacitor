import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WorkSymbols } from './WorkSymbols';
import type { WorkSymbols as Symbols } from '../types/work';

function tiles(symbols: Symbols) {
  const { container } = render(<WorkSymbols symbols={symbols} />);
  return Array.from(container.querySelectorAll<HTMLElement>('[role="img"]'));
}

const base: Symbols = { rating: '', warnings: [], categories: [], complete: '' };

describe('WorkSymbols (quadradinhos do AO3)', () => {
  it('sempre 4 quadrados: rating, categoria, aviso e status', () => {
    const nodes = tiles({
      ...base,
      rating: 'Mature',
      ratingClass: 'rating-mature',
      warnings: ['Graphic Depictions Of Violence', 'Major Character Death'],
      warningClass: 'warning-yes',
      categories: ['M/M'],
      categoryClass: 'category-slash',
      complete: 'Complete Work',
      completeClass: 'complete-yes',
    });
    expect(nodes).toHaveLength(4);
    expect(nodes[0]).toHaveTextContent('M');
    expect(nodes[0]!.style.backgroundColor).toBe('rgb(230, 115, 0)');
    expect(nodes[1]!.querySelector('.lucide-mars')).not.toBeNull();
    expect(nodes[1]!.style.backgroundColor).toBe('rgb(0, 67, 167)');
    expect(nodes[2]).toHaveTextContent('!');
    expect(nodes[2]!.style.backgroundColor).toBe('rgb(153, 0, 0)');
    expect(nodes[3]!.querySelector('.lucide-check')).not.toBeNull();
    expect(nodes[3]!.style.backgroundColor).toBe('rgb(120, 167, 0)');
  });

  it('cada canto arredonda só o lado de fora (o bloco lê como um quadrado arredondado)', () => {
    const nodes = tiles({ ...base, rating: 'Mature', categories: ['M/M'], complete: 'Complete Work' });
    expect(nodes[0]!.style.borderRadius).toBe('8px 2px 2px 2px');
    expect(nodes[1]!.style.borderRadius).toBe('2px 8px 2px 2px');
    expect(nodes[2]!.style.borderRadius).toBe('2px 2px 2px 8px');
    expect(nodes[3]!.style.borderRadius).toBe('2px 2px 8px 2px');
  });

  it('categoria F/M mostra os dois símbolos (marte + vênus)', () => {
    const nodes = tiles({ ...base, categories: ['F/M'], categoryClass: 'category-het' });
    expect(nodes[1]!.querySelector('.lucide-mars')).not.toBeNull();
    expect(nodes[1]!.querySelector('.lucide-venus')).not.toBeNull();
  });

  it('mais de uma categoria vira quadradinhos menores, só cor, no slot da categoria', () => {
    const nodes = tiles({ ...base, categories: ['F/M', 'M/M'], categoryClass: 'category-multi' });
    expect(nodes).toHaveLength(4);
    const chips = nodes[1]!;
    expect(chips.getAttribute('aria-label')).toBe('F/M, M/M');
    const colors = Array.from(chips.children).map((c) => (c as HTMLElement).style.backgroundColor);
    expect(colors.slice(0, 2)).toEqual(['rgb(176, 27, 93)', 'rgb(0, 67, 167)']);
  });

  it('cache antigo sem classes: infere pelo texto', () => {
    const nodes = tiles({
      ...base,
      rating: 'Teen',
      warnings: ['Choose Not To Use Archive Warnings', 'No Archive Warnings Apply'],
      categories: ['M/M'],
    });
    expect(nodes[0]).toHaveTextContent('T');
    expect(nodes[0]!.style.backgroundColor).toBe('rgb(230, 210, 0)');
    expect(nodes[2]).toHaveTextContent('!');
    expect(nodes[2]!.style.backgroundColor).toBe('rgb(230, 115, 0)'); // laranja (escolheu não avisar)
    expect(nodes[3]!.textContent).toBe(''); // status desconhecido -> vazio
    expect(nodes[3]!.style.backgroundColor).toBe('');
  });

  it('em andamento: quadrado branco com reticências', () => {
    const nodes = tiles({ ...base, complete: 'Work in Progress', completeClass: 'complete-no' });
    expect(nodes[3]!.querySelector('.lucide-ellipsis')).not.toBeNull();
    expect(nodes[3]!.style.backgroundColor).toBe('');
    expect(nodes[3]!.style.color).toBe('rgb(113, 113, 122)');
  });

  it('não abre vão no meio quando o bloco estica dentro de um flex', () => {
    const { container } = render(
      <div style={{ display: 'flex' }}>
        <WorkSymbols symbols={{ ...base, rating: 'Mature', categories: ['M/M'] }} />
        <div style={{ height: 120 }} />
      </div>,
    );
    const grid = container.querySelector<HTMLElement>('[role="img"]')!.parentElement!;
    expect(grid.style.gridTemplateRows).toBe('repeat(2, 25px)');
    expect(grid.classList.contains('content-start')).toBe(true);
  });

  it('sem avisos e sem categoria: quadrados vazios', () => {
    const nodes = tiles({ ...base, rating: 'Not Rated', warningClass: 'warning-no', categories: [] });
    for (const n of nodes) {
      expect(n.textContent).toBe('');
      expect(n.style.backgroundColor).toBe('');
    }
  });
});
