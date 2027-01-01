// Counts this page view for the site's own statistics. No cookies, nothing stored in the browser.
// The app does the same from src/lib/hit.ts.
(function () {
  // Inside the Android app, what src/lib/in-app.ts explains.
  try {
    if (document.referrer.startsWith('android-app://com.menduch.app')) {
      sessionStorage.setItem('menduch.app', '1');
    }
    if (sessionStorage.getItem('menduch.app') === '1') {
      document.documentElement.classList.add('en-app');
      var css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = '/app/app.css';
      document.head.append(css);
      if (navigator.serviceWorker) navigator.serviceWorker.register('/sw.js').catch(function () {});
    }
  } catch {
    // Without storage it is the same site, with its links.
  }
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
      var link = e.target.closest && e.target.closest('a[href^="https://malkadigital.com"]');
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
