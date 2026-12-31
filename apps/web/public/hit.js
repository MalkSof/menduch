// Counts this page view for the site's own statistics. No cookies, nothing stored in the browser.
// The app does the same from src/lib/hit.ts.
(function () {
  try {
    // Our links say where they were posted: `?utm_source=instagram`, or `?r=ig` for short.
    var query = new URLSearchParams(location.search);
    var source = (query.get('utm_source') || query.get('r') || '').slice(0, 60);
    var body = JSON.stringify({
      path: location.pathname,
      referrer: document.referrer,
      source: source || undefined,
    });
    navigator.sendBeacon('/api/hit', new Blob([body], { type: 'application/json' }));
    // Clicks on MalkaDigital's ads and links, counted under the page's folder.
    addEventListener('click', function (e) {
      var link =
        e.target.closest && e.target.closest('.malka-ad a, a[href^="https://malkadigital.com"]');
      var ask = e.target.closest && e.target.closest('.pedir-aviso');
      var channel = e.target.closest && e.target.closest('a[href*="youtube.com/@Malka_Digital"]');
      if (!link && !ask && !channel) return;
      var place = channel
        ? 'youtube'
        : ask
          ? 'publicitar'
          : location.pathname.replace(/^\/|\/[^/]*$/g, '');
      var path = '/aviso/' + place;
      var click = new Blob([JSON.stringify({ path: path })], { type: 'application/json' });
      navigator.sendBeacon('/api/hit', click);
    });
  } catch {
    // Never get in the way of the page.
  }
})();
