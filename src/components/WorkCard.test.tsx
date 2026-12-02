import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import '../i18n';
import { WorkCard } from './WorkCard';
import type { Work } from '../types/work';

afterEach(cleanup);

const work: Work = {
  id: '1',
  title: 'Obra de teste',
  author: 'autora',
  fandoms: ['Fandom de teste'],
  rating: 'General',
  warnings: [],
  relationships: [],
  characters: [],
  freeforms: [],
  summary: '',
  symbols: { rating: 'General', warnings: [], categories: [], complete: '' },
  language: 'Português brasileiro',
  updatedAt: '2026-01-01',
  stats: { words: 1000, chapters: '1/1', chaptersPosted: 1, chaptersTotal: 1, kudos: 10, hits: 20, bookmarks: 0, comments: 0 },
};

function renderCard(rank?: number) {
  return render(
    <MemoryRouter>
      <WorkCard work={work} rank={rank} />
    </MemoryRouter>,
  );
}

describe('WorkCard (ranking)', () => {
  it('1º lugar: número outlined dourado, atrás do card', () => {
    const { container } = renderCard(1);
    const num = container.querySelector<HTMLElement>('span[aria-hidden="true"]')!;
    expect(num.textContent).toBe('1');
    const style = num.getAttribute('style') ?? '';
    expect(style).toContain('font-size: 96px');
    expect(style).toContain('var(--rank-gold)');
    expect(style).toContain('linear-gradient');
    expect(style).toContain('rotate(-7deg)');
    // Preenchimento igual ao fundo do app + contorno pintado por baixo.
    expect(style).toContain('var(--background)');
    // Card ocupa a largura toda; o número fica atrás, com a parte de cima à mostra.
    expect(container.firstElementChild!.className).toContain('pt-16');
    expect(container.firstElementChild!.className).not.toContain('pl-');
    expect(container.querySelector('a')).not.toBeNull();
    // Kudos em pílula fora do card, com a cor da colocação e degradê.
    const kudos = screen.getByText('10');
    expect(kudos.parentElement!.getAttribute('style') ?? '').toContain('var(--rank-gold-pill)');
    expect(kudos.parentElement!.getAttribute('style') ?? '').toContain('linear-gradient');
  });

  it('dois dígitos: número menor e inteiro (10 não pode parecer 1)', () => {
    const { container } = renderCard(10);
    const num = container.querySelector<HTMLElement>('span[aria-hidden="true"]')!;
    expect(num.textContent).toBe('10');
    expect(num.getAttribute('style') ?? '').toContain('font-size: 68px');
  });

  it('ranking: card simplificado (título em 1 linha e autor; kudos fora)', () => {
    renderCard(1);
    expect(screen.getByText('Obra de teste').className).toContain('truncate');
    expect(screen.queryByText('Fandom de teste')).toBeNull();
    expect(screen.getByText(/autora/)).toBeInTheDocument();
    expect(screen.getByText('10')).toBeInTheDocument(); // kudos na pílula
  });

  it('2º e 3º: prata e bronze', () => {
    renderCard(2);
    expect(screen.getByText('2').getAttribute('style')).toContain('var(--rank-silver)');
    renderCard(3);
    expect(screen.getByText('3').getAttribute('style')).toContain('var(--rank-bronze)');
  });

  it('fora do pódio: cinza', () => {
    renderCard(4);
    expect(screen.getByText('4').getAttribute('style')).toContain('var(--rank-gray)');
  });

  it('sem rank: sem número e sem recuo', () => {
    const { container } = renderCard();
    expect(container.firstElementChild!.tagName).toBe('A');
    expect(container.querySelector('span[aria-hidden="true"]')).toBeNull();
  });
});
