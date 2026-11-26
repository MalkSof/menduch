import { createI18n } from 'vue-i18n';
import en from './en';
import es from './es';

const saved = (() => {
  try {
    return localStorage.getItem('menduch.locale');
  } catch {
    return null;
  }
})();

export const i18n = createI18n({
  legacy: false,
  locale: saved === 'en' ? 'en' : 'es',
  fallbackLocale: 'es',
  messages: { es, en },
});

export function setLocale(locale: 'es' | 'en') {
  i18n.global.locale.value = locale;
  try {
    localStorage.setItem('menduch.locale', locale);
  } catch {
    // storage unavailable
  }
  document.documentElement.lang = locale;
}
