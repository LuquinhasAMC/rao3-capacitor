import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter, RouterProvider } from 'react-router';
import './index.css';
import './i18n';
import { initTheme, interfaceEffectsEnabled } from './store/useSettingsStore';
import { AppShell } from './components/AppShell';

initTheme();

const router = createHashRouter([
  {
    path: '*',
    element: <AppShell />,
  },
]);

function hideBoot(): void {
  const boot = document.getElementById('boot');
  if (!boot || boot.classList.contains('is-done')) return;
  boot.classList.add('is-done');
  window.setTimeout(() => boot.remove(), 260);
}

/**
 * Compila o filtro de blur enquanto a tela de abertura ainda cobre o app.
 * Sem isso, a primeira troca de aba/tela paga a compilação do shader no meio
 * da animação e o gesto parece travado.
 */
function prewarmNavigationEffects(): void {
  if (!interfaceEffectsEnabled()) return;
  const tabView = document.querySelector<HTMLElement>('[data-tab-view]');
  const panel = document.querySelector<HTMLElement>('[data-tab-panel]');
  const targets = [tabView, panel].filter((el): el is HTMLElement => el !== null);
  if (targets.length === 0) return;
  for (const el of targets) {
    el.style.filter = 'blur(0.01px)';
    el.style.willChange = 'filter';
  }
  requestAnimationFrame(() => requestAnimationFrame(() => {
    for (const el of targets) {
      el.style.filter = '';
      el.style.willChange = '';
    }
  }));
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);

requestAnimationFrame(() => {
  prewarmNavigationEffects();
  const fontsReady = typeof document.fonts !== 'undefined'
    ? document.fonts.ready.catch(() => undefined)
    : Promise.resolve();
  // A tela de abertura fica no mínimo um frame completo e no máximo ~1,2s:
  // fonte lenta não pode segurar o app, e o primeiro frame não pisca.
  const minimum = new Promise<void>((resolve) => window.setTimeout(resolve, 220));
  const maximum = new Promise<void>((resolve) => window.setTimeout(resolve, 1200));
  void Promise.race([Promise.all([fontsReady, minimum]), maximum]).then(() => {
    requestAnimationFrame(() => requestAnimationFrame(hideBoot));
  });
});

// Rede de segurança: se o WebView ficar sem frames (app em segundo plano ou
// compositor travado), a abertura não pode prender o usuário para sempre.
window.setTimeout(hideBoot, 1800);
