// Tells Bing and the other search engines of indexnow.org (not Google) that pages changed. Run it
// after publishing: `node scripts/indexnow.mjs`. The key is public: it only proves that whoever
// sends it can put a file on the site.
const key = 'dd16730c339f66a988aee720d94f6d37';
const sitemap = await (await fetch('https://menduch.com/sitemap.xml')).text();
const urlList = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: 'menduch.com', key, urlList }),
});
// 200 and 202 both mean received.
console.log(`${urlList.length} addresses: ${res.status} ${res.statusText}`);
if (!res.ok) process.exitCode = 1;
