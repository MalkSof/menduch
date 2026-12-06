// Counts this page view for the site's own statistics. No cookies, nothing stored in the browser.
// The app does the same from src/lib/hit.ts.
(function () {
  try {
    var body = JSON.stringify({ path: location.pathname, referrer: document.referrer });
    navigator.sendBeacon('/api/hit', new Blob([body], { type: 'application/json' }));
  } catch {
    // Never get in the way of the page.
  }
})();
