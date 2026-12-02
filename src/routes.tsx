import { Navigate, type RouteObject } from 'react-router';
import { SearchQueryPage } from './pages/SearchQueryPage';
import { SearchResultsPage } from './pages/SearchResultsPage';
import { SearchFiltersPage } from './pages/SearchFiltersPage';
import { WorkPage } from './pages/WorkPage';
import { OfflineWorkPage } from './pages/OfflineWorkPage';
import { ChapterPage } from './pages/ChapterPage';
import { TranslatePage } from './pages/TranslatePage';
import { AppearancePage } from './pages/settings/AppearancePage';
import { ReadingPage } from './pages/settings/ReadingPage';
import { TranslationPage } from './pages/settings/TranslationPage';
import { StoragePage } from './pages/settings/StoragePage';
import { AboutPage } from './pages/settings/AboutPage';
import { Onboarding } from './onboarding/Onboarding';

export const TAB_PATHS = ['/library', '/search', '/settings'] as const;

export function tabIndexFor(pathname: string): number {
  return TAB_PATHS.indexOf(pathname as (typeof TAB_PATHS)[number]);
}

/** Aba que fica visível atrás de uma tela sobreposta. */
export function tabBehind(pathname: string): number {
  if (pathname.startsWith('/settings')) return 2;
  if (pathname.startsWith('/search')) return 1;
  if (pathname.startsWith('/offline')) return 0;
  return -1;
}

export const appRoutes: RouteObject[] = [
  { path: '/', element: <Navigate to="/library" replace /> },
  // Apresentação inicial: é uma página própria (/welcome) e roda sozinha,
  // sem as barras do app — o AppShell cuida disso.
  { path: '/welcome', element: <Onboarding /> },
  // As raízes das abas são desenhadas pelo MainTabView (ficam sempre montadas).
  { path: '/library' },
  { path: '/search' },
  { path: '/settings' },
  { path: '/search/q', element: <SearchQueryPage /> },
  { path: '/search/results', element: <SearchResultsPage /> },
  { path: '/search/filters', element: <SearchFiltersPage /> },
  { path: '/work/:id', element: <WorkPage /> },
  { path: '/offline/:id', element: <OfflineWorkPage /> },
  { path: '/chapter/:chapterId', element: <ChapterPage /> },
  { path: '/chapter/:chapterId/translate', element: <TranslatePage /> },
  { path: '/settings/appearance', element: <AppearancePage /> },
  { path: '/settings/reading', element: <ReadingPage /> },
  { path: '/settings/translation', element: <TranslationPage /> },
  { path: '/settings/storage', element: <StoragePage /> },
  { path: '/settings/about', element: <AboutPage /> },
  { path: '*', element: <Navigate to="/library" replace /> },
];
