import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import pt from './pt.json';
import en from './en.json';

const stored = typeof localStorage !== 'undefined' ? localStorage.getItem('rao3.lang') : null;

void i18n.use(initReactI18next).init({
  resources: { pt: { translation: pt }, en: { translation: en } },
  // Inglês é o padrão do app; a escolha fica salva para as próximas aberturas.
  lng: stored === 'en' || stored === 'pt' ? stored : 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export function setAppLanguage(lng: 'pt' | 'en'): void {
  localStorage.setItem('rao3.lang', lng);
  void i18n.changeLanguage(lng);
}

export default i18n;
