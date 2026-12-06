/**
 * Tells the server that a page was opened, for the site's own visit count (see /admin).
 * No cookies and nothing stored in the browser; the server keeps a daily count per page.
 */
export function hit(path: string, referrer = ''): void {
  try {
    const body = new Blob([JSON.stringify({ path, referrer })], { type: 'application/json' });
    navigator.sendBeacon('/api/hit', body);
  } catch {
    // Counting visits must never get in the way of the page.
  }
}
