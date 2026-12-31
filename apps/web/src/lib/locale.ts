import { toEnglish, toSpanish } from '../en/addresses';
import { hrefIn, type Locale } from '../games';

/**
 * The address decides the language: `/en/truco` is the English copy of `/truco`. Sign-in and
 * consent also open from outside, at an address without a language: there we use the last one the
 * visitor used.
 */
const { pathname } = window.location;
const underEnglish = /^\/en(?:\/|$)/.test(pathname);
const KEY = 'menduch.locale';

function detect(): Locale {
  try {
    if (/^\/(?:login|consent)$/.test(pathname)) {
      return localStorage.getItem(KEY) === 'en' ? 'en' : 'es';
    }
    localStorage.setItem(KEY, underEnglish ? 'en' : 'es');
  } catch {
    // storage unavailable
  }
  return underEnglish ? 'en' : 'es';
}
export const locale: Locale = detect();
/** What the router adds before every path. */
export const base = underEnglish ? '/en/' : '/';

/** Keeps the choice of whoever changes the language, for the addresses that do not say one. */
export function remember(): void {
  try {
    localStorage.setItem(KEY, locale === 'es' ? 'en' : 'es');
  } catch {
    // storage unavailable
  }
}

/** A page or a picture outside the app, in the visitor's language. */
export const link = (href: string) => hrefIn(locale, href);

/** This same screen in the other language. */
export function otherLanguage(path: string): string {
  if (locale === 'es') return toEnglish(path) ?? '/en/';
  return underEnglish ? (toSpanish(`/en${path}`) ?? '/') : path;
}
