import { createI18n } from 'vue-i18n';
import { locale } from '../lib/locale';
import en from './en';
import es from './es';

export const i18n = createI18n({
  legacy: false,
  locale,
  fallbackLocale: 'es',
  messages: { es, en },
});
document.documentElement.lang = locale;
