/**
 * Whether Menduch is running inside its Android app (see /android). The app is this same site in
 * full screen, and Chrome says so in the referrer of the first page; the tab remembers it.
 *
 * Children install it from Google Play, whose rules for them are stricter than ours: in the app there
 * are no accounts, no typed messages and no links to buy or contact anything. `/app/app.css` hides
 * those links; screens with something else to change read `inApp`.
 * The pages of public/ do the same in hit.js.
 */
const REFERRER = 'android-app://com.menduch.app';
const KEY = 'menduch.app';

function detect(): boolean {
  try {
    if (document.referrer.startsWith(REFERRER)) sessionStorage.setItem(KEY, '1');
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return document.referrer.startsWith(REFERRER);
  }
}
export const inApp = detect();

/** What changes in every screen. Called once, when the site starts. */
export function settleInApp(): void {
  if (!inApp) return;
  document.documentElement.classList.add('en-app');
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = '/app/app.css';
  document.head.append(css);
  // Only for the page that says there is no connection. Nothing else is kept.
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => null);
}

/**
 * The page of the app on Google Play. Empty until it is published: then, with its address here, the
 * home page offers the app to whoever comes with an Android phone.
 * https://play.google.com/store/apps/details?id=com.menduch.app
 */
export const PLAY_URL: string = '';

/** Whether to offer the app to this visitor. */
export const offersApp = (url = PLAY_URL, agent = navigator.userAgent, here = inApp) =>
  url !== '' && !here && /Android/.test(agent) && !/; wv\)/.test(agent);
