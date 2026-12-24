export const CACHE = {
  chapterTTLms: 30 * 24 * 3600 * 1000,
  searchTTLms: 6 * 3600 * 1000,
  workTTLms: 24 * 3600 * 1000,
  trendingTTLms: 2 * 3600 * 1000,
};
export const STORE_KEYS = {
  favoritesIds: 'rao3.favorites.ids', favoritesMap: 'rao3.favorites.map',
  history: 'rao3.history', reader: 'rao3.reader', settings: 'rao3.settings',
  searchHistory: 'rao3.search-history',
  searchPresets: 'rao3.search-presets',
  offline: 'rao3.offline',
  updateDismissed: 'rao3.update.dismissed',
  translations: 'rao3.translation-cache.v1', models: 'rao3.models',
  removedModels: 'rao3.models.removed',
  cachePrefix: 'rao3.cache.', chapterIndex: 'rao3.cache.index.chapters',
};
