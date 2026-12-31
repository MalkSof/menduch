import { GAMES, GUIDES, ICONS, needsIcon, PHONE_GROUPS, phoneGroup } from './games.ts';
import es from './i18n/es.ts';

/**
 * The app draws its screens with JavaScript. index.html also carries them as plain HTML, for the
 * moment before the app starts and for search engines and assistants that do not run scripts. These
 * functions write that copy at build time (vite.config.ts), from the same texts the app uses, so
 * the two cannot drift apart. Same markup as HomeView.vue, TrucoView.vue and SiteFooter.vue.
 */
const SITE = 'https://menduch.com';
const MALKA = 'https://malkadigital.com/#organization';

const esc = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const ld = (graph: object[]) =>
  `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  }).replaceAll('<', '\\u003c')}</script>`;

const faqHtml = (faq: readonly { q: string; a: string }[]) =>
  `<dl class="faq">${faq
    .map(({ q, a }) => `<div><dt>${esc(q)}</dt><dd>${esc(a)}</dd></div>`)
    .join('')}</dl>`;

function groupHtml(i: number): string {
  const group = phoneGroup(i);
  return group ? `<p class="game-group on-phone">${esc(group.es)}</p>` : '';
}

function gameCards(): string {
  return GAMES.map(
    (g, i) => `${groupHtml(i)}<article class="game game-${g.phone}" style="--game: ${g.color}">
      <a class="game-pic" href="${g.href}" tabindex="-1" aria-hidden="true"><img src="${g.image}" alt="" width="1200" height="750" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} /></a>
      <div class="game-in">
        <h2>${esc(g.name.es)}</h2>
        <p${g.phoneText ? ' class="not-phone"' : ''}>${esc(g.text.es)}</p>
        ${g.phoneText ? `<p class="on-phone">${esc(g.phoneText.es)}</p>` : ''}
        <p class="game-needs not-phone"><svg viewBox="0 0 24 24" aria-hidden="true">${needsIcon(g)}</svg>${esc(g.needs.es)}</p>
        <p class="game-needs on-phone"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[g.phone]}</svg>${esc(PHONE_GROUPS[g.phone].needs.es)}</p>
        <div class="game-go">
          <a class="go" href="${g.href}" aria-label="${esc(`${es.home.play}: ${g.name.es}`)}">${esc(es.home.play)}</a>
          ${g.phone === 'computer' ? `<a class="go-alt on-phone" href="${g.href}">${esc(es.home.look)}</a>` : ''}
          ${g.friendHref ? `<a class="go-alt" href="${g.friendHref}" aria-label="${esc(`${es.home.friend}: ${g.name.es}`)}">${esc(es.home.friend)}</a>` : ''}
        </div>
      </div>
    </article>`,
  ).join('\n');
}

const homeBody = () => `<div class="home">
  <header class="home-top"><h1>${esc(es.home.title)}</h1><p>${esc(es.home.lead)}</p></header>
  <section class="games" aria-label="${esc(es.home.games)}">${gameCards()}</section>
  <section class="home-faq"><h2>${esc(es.home.faqTitle)}</h2>${faqHtml(es.home.faq)}</section>
</div>`;

const trucoBody = () => `<div class="home">
  <section class="hero-felt truco-hero">
    <h1>${esc(es.trucoPage.title)}</h1>
    <p>${esc(es.trucoPage.lead)}</p>
    <noscript><p>Para jugar hace falta JavaScript.</p></noscript>
  </section>
  <section><h2>${esc(es.trucoPage.friendsTitle)}</h2><p>${esc(es.trucoPage.friendsText)}</p></section>
  <section><h2>${esc(es.trucoPage.ownTitle)}</h2><p>${esc(es.trucoPage.ownText)}</p></section>
  <section><h2>${esc(es.trucoPage.howTitle)}</h2><ol>${es.trucoPage.how.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
  <p><a href="/como-jugar-al-truco/">${esc(es.trucoPage.rules)}</a> · <a href="/valor-de-las-cartas-del-truco/">${esc(es.trucoPage.cards)}</a> · <a href="/como-se-cuenta-el-envido/">${esc(es.trucoPage.envido)}</a> · <a href="/senas-del-truco/">${esc(es.trucoPage.signs)}</a></p></section>
  <section class="home-faq"><h2>${esc(es.trucoPage.faqTitle)}</h2>${faqHtml(es.trucoPage.faq)}</section>
</div>`;

const footer = () => `<footer class="foot"><div class="foot-in">
  <nav><h2>${esc(es.foot.games)}</h2>${GAMES.map((g) => `<a href="${g.href}">${esc(g.name.es)}</a>`).join('')}</nav>
  <nav><h2>${esc(es.foot.guides)}</h2>${GUIDES.map(([href, label]) => `<a href="${href}">${esc(label)}</a>`).join('')}</nav>
  <nav><h2>Menduch</h2><a href="/acerca/">${esc(es.foot.about)}</a><a href="/rankings">${esc(es.foot.rankings)}</a></nav>
</div></footer>`;

const publisher = {
  '@type': 'Organization',
  '@id': MALKA,
  name: 'MalkaDigital',
  url: 'https://malkadigital.com/',
};
const website = {
  '@type': 'WebSite',
  '@id': `${SITE}/#website`,
  url: `${SITE}/`,
  name: 'Menduch',
  inLanguage: 'es-AR',
  publisher: { '@id': MALKA },
};
const videoGame = (g: (typeof GAMES)[number]) => ({
  '@type': ['VideoGame', 'WebApplication'],
  '@id': `${SITE}${g.href}#game`,
  name: g.name.es,
  url: `${SITE}${g.href}`,
  description: g.text.es,
  genre: g.genre,
  image: `${SITE}${g.image}`,
  gamePlatform: 'Navegador web',
  applicationCategory: 'GameApplication',
  operatingSystem: 'Cualquiera con navegador web',
  inLanguage: 'es-AR',
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'ARS' },
  publisher: { '@id': MALKA },
});

const homeData = () =>
  ld([
    publisher,
    website,
    {
      '@type': 'ItemList',
      name: es.home.games,
      itemListElement: GAMES.map((g, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        item: videoGame(g),
      })),
    },
  ]);

const trucoData = () =>
  ld([
    publisher,
    website,
    ...GAMES.filter((g) => g.id === 'truco').map(videoGame),
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Menduch', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: 'Truco', item: `${SITE}/truco` },
      ],
    },
  ]);

const PARTS: Record<string, () => string> = {
  'home-data': homeData,
  'truco-data': trucoData,
  'home-body': homeBody,
  'truco-body': trucoBody,
  footer,
};

/** Fills the `<!--part:name-->` marks of index.html. An unknown name stops the build. */
export function fillShell(html: string): string {
  return html.replace(/<!--part:([\w-]+)-->/g, (_mark, name: string) => {
    const part = PARTS[name];
    if (!part) throw new Error(`index.html asks for an unknown part: ${name}`);
    return part();
  });
}
