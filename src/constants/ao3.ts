// Endpoints públicos do AO3. Apenas conteúdo público — sem login.
export const AO3_URL = 'https://archiveofourown.org';
export const USER_AGENT = 'RAO3/1.0 - Educational Fanfiction Reader (contact: email@example.com)';
// Formulário oficial de doações da OTW (Organization for Transformative Works).
export const OTW_SUPPORT_URL = 'https://otw.org/donate';
export const APP_BUILD = 'cap.3';

// Valor do rótulo de categoria -> classe do ícone no AO3 (usada também no parse).
export const CATEGORY_CLASS_BY_VALUE: Record<string, string> = {
  'f/f': 'category-femslash',
  'f/m': 'category-het',
  gen: 'category-gen',
  'm/m': 'category-slash',
  multi: 'category-multi',
  other: 'category-other',
};

// Cor de cada categoria (amostrada dos ícones do AO3): usada nos quadradinhos
// menores de obras com mais de uma categoria, como no ícone "Multi" do AO3.
export const CATEGORY_COLOR_BY_VALUE: Record<string, string> = {
  'f/f': '#d70d2e',
  'f/m': '#b01b5d',
  gen: '#78a700',
  'm/m': '#0043a7',
  multi: '#8a8a8a',
  other: '#000000',
};

export const endpoints = {
  search: (q: string, page = 1) => `/works/search?work_search[query]=${encodeURIComponent(q)}&page=${page}`,
  recent: () => '/works',
  topKudos: () => '/works/search?work_search[sort_column]=kudos_count',
  work: (id: string) => `/works/${id}?view_adult=true`,
  navigate: (id: string) => `/works/${id}/navigate?view_adult=true`,
  chapter: (workId: string, chapterId: string) => `/works/${workId}/chapters/${chapterId}?view_adult=true`,
};
