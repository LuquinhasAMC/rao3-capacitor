import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import '../i18n';
import { BottomNav } from './BottomNav';

afterEach(cleanup);

function LocationProbe() {
  return <span data-testid="path">{useLocation().pathname}</span>;
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <BottomNav />
      <LocationProbe />
    </MemoryRouter>,
  );
}

/**
 * Regressão: no Android, pointer-events-auto apenas nos filhos de uma raiz
 * pointer-events-none não foi confiável. A raiz visível precisa ser
 * clicável, e as abas precisam navegar com um toque normal.
 */
describe('BottomNav (interação)', () => {
  it('a raiz e a navigationBar recebem ponteiro nas abas', () => {
    const { container } = renderAt('/library');
    expect(container.firstElementChild?.className).toContain('pointer-events-auto');
    expect(container.querySelector('.bottom-bar-main')?.className).toContain('pointer-events-auto');
    expect(container.querySelector('.bottom-bar-controls')?.className).toContain('pointer-events-none');
  });

  it('um toque em outra aba navega normalmente', () => {
    const { container, getByTestId } = renderAt('/library');
    const tabs = container.querySelectorAll<HTMLButtonElement>('.bottom-bar-main button');
    expect(tabs).toHaveLength(3);
    fireEvent.click(tabs[1]!);
    expect(getByTestId('path').textContent).toBe('/search');
  });

  it('a rota inicial "/" também deixa a navigationBar clicável', () => {
    const { container, getByTestId } = renderAt('/');
    expect(container.firstElementChild?.className).toContain('pointer-events-auto');
    expect(container.querySelector('.bottom-bar-main')?.className).toContain('pointer-events-auto');
    expect(container.querySelector('.bottom-bar-controls')?.className).toContain('pointer-events-none');
    const tabs = container.querySelectorAll<HTMLButtonElement>('.bottom-bar-main button');
    fireEvent.click(tabs[1]!);
    expect(getByTestId('path').textContent).toBe('/search');
  });

  it('bottomBar de controles recebe ponteiro nas telas internas', () => {
    const { container } = renderAt('/work/1');
    expect(container.firstElementChild?.className).toContain('pointer-events-auto');
    expect(container.querySelector('.bottom-bar-main')?.className).toContain('pointer-events-none');
    expect(container.querySelector('.bottom-bar-controls')?.className).toContain('pointer-events-auto');
  });
});
