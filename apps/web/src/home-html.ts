import {
  columnsFor,
  GAMES,
  GUIDES,
  hrefIn,
  needsOf,
  SECTIONS,
  type Game,
  type Locale,
  type Needs,
} from './games.ts';
import { STEP_ICONS, STEP_PHONE_ICON } from './home-steps.ts';
import en from './i18n/en.ts';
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

const svg = (size: number, icon: string, where = '') =>
  `<svg${where} viewBox="0 0 ${size} ${size}" aria-hidden="true">${icon}</svg>`;
/** One text for computers and another for phones. */
const both = (computer: string, phone: string) =>
  `<span class="not-phone">${esc(computer)}</span> <span class="on-phone">${esc(phone)}</span>`;

/** The parts of one language. */
function partsIn(lang: Locale): Record<string, () => string> {
  const t = lang === 'en' ? en : es;
  const to = (href: string) => hrefIn(lang, href);

  const needs = (need: Needs, where: string) =>
    `<p class="game-needs ${where}">${svg(24, need.icon)}${esc(need.label[lang])}</p>`;

  const card = (g: Game, first = false) =>
    `<article class="game game-${g.phone}" style="--game: ${g.color}">
      <a class="game-pic" href="${to(g.href)}" tabindex="-1" aria-hidden="true"><img src="${to(g.image)}" alt="" width="1200" height="750" ${first ? 'fetchpriority="high"' : 'loading="lazy"'} /></a>
      <div class="game-in">
        ${needs(needsOf(g).computer, 'not-phone')}${needs(needsOf(g).phone, 'on-phone')}
        <h3><a href="${to(g.href)}">${esc(g.name[lang])}</a></h3>
        <p${g.phoneText ? ' class="not-phone"' : ''}>${esc(g.text[lang])}</p>
        ${g.phoneText ? `<p class="on-phone">${esc(g.phoneText[lang])}</p>` : ''}
        <div class="game-go">
          <a class="go" href="${to(g.href)}" aria-label="${esc(`${t.home.play}: ${g.name[lang]}`)}">${esc(t.home.play)}</a>
          ${g.phone === 'computer' ? `<a class="go-alt on-phone" href="${to(g.href)}">${esc(t.home.look)}</a>` : ''}
          ${g.friendHref ? `<a class="go-alt" href="${to(g.friendHref)}" aria-label="${esc(`${t.home.friend}: ${g.name[lang]}`)}">${esc(t.home.friend)}</a>` : ''}
        </div>
      </div>
    </article>`;

  const steps = () =>
    STEP_ICONS.map((icon, i) =>
      i === 0
        ? `<li>${svg(64, icon, ' class="not-phone"')}${svg(64, STEP_PHONE_ICON, ' class="on-phone"')}${both(t.home.steps[0] ?? '', t.home.stepPhone)}</li>`
        : `<li>${svg(64, icon)}<span>${esc(t.home.steps[i] ?? '')}</span></li>`,
    ).join('');

  const more = () =>
    SECTIONS.more
      .map(
        (g, i, all) =>
          `${g.phone === 'computer' && all[i - 1]?.phone !== 'computer' ? `<h2 class="game-group on-phone">${esc(t.home.computerPhone)}</h2>` : ''}${card(g)}`,
      )
      .join('\n');

  const homeBody = () => `<div class="home">
  <header class="home-top"><h1>${esc(t.home.title)}</h1><p>${esc(t.home.lead)}</p></header>
  <section class="with-camera"><h2>${both(t.home.camera, t.home.cameraPhone)}</h2><ol class="steps">${steps()}</ol>
  <div class="games" style="--cols: ${columnsFor(SECTIONS.camera.length)}">${SECTIONS.camera.map((g, i) => card(g, i === 0)).join('\n')}</div>
  <p class="camera-note">${esc(t.home.private)} ${both(t.home.noCamera, t.home.noCameraPhone)} <a href="${to('/juegos-con-camara/')}">${esc(t.home.cameraGuide)}</a></p></section>
  <section><h2>${both(t.home.more, t.home.morePhone)}</h2><div class="games" style="--cols: ${columnsFor(SECTIONS.more.length)}">${more()}</div></section>
  <section><h2>${esc(t.home.withOthers)}</h2><div class="others">
    <article class="invite"><h3>${esc(t.home.invite)}</h3><p>${esc(t.home.inviteText)}</p><a class="go" href="https://wa.me/?text=${encodeURIComponent(`${t.home.inviteMessage} ${SITE}${to('/')}`)}">${esc(t.home.inviteGo)}</a></article>
    <article><h3>${esc(t.home.together)}</h3><p class="not-phone">${esc(t.home.togetherText)}</p><p class="on-phone">${esc(t.home.togetherPhone)}</p><a class="go" href="${to('/juntos/')}">${both(t.home.togetherGo, t.home.togetherPhoneGo)}</a></article>
    <article class="online"><h3>${esc(t.home.online)}</h3><p>${esc(t.home.onlineText)}</p><a class="go" href="${to('/ping-pong/')}?online">${esc(t.home.onlineGo)}</a></article>
  </div></section>
  <section class="home-faq"><h2>${esc(t.home.faqTitle)}</h2>${faqHtml(t.home.faq)}</section>
</div>`;

  const trucoBody = () => `<div class="home">
  <section class="hero-felt truco-hero">
    <h1>${esc(t.trucoPage.title)}</h1>
    <p>${esc(t.trucoPage.lead)}</p>
    <noscript><p>${lang === 'en' ? 'You need JavaScript to play.' : 'Para jugar hace falta JavaScript.'}</p></noscript>
  </section>
  <section><h2>${esc(t.trucoPage.friendsTitle)}</h2><p>${esc(t.trucoPage.friendsText)}</p></section>
  <section><h2>${esc(t.trucoPage.ownTitle)}</h2><p>${esc(t.trucoPage.ownText)}</p></section>
  <section><h2>${esc(t.trucoPage.howTitle)}</h2><ol>${t.trucoPage.how.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
  <p><a href="${to('/como-jugar-al-truco/')}">${esc(t.trucoPage.rules)}</a> · <a href="${to('/valor-de-las-cartas-del-truco/')}">${esc(t.trucoPage.cards)}</a> · <a href="${to('/como-se-cuenta-el-envido/')}">${esc(t.trucoPage.envido)}</a> · <a href="${to('/senas-del-truco/')}">${esc(t.trucoPage.signs)}</a></p></section>
  <section class="home-faq"><h2>${esc(t.trucoPage.faqTitle)}</h2>${faqHtml(t.trucoPage.faq)}</section>
</div>`;

  const footer = () => `<footer class="foot"><div class="foot-in">
  <nav><h2>${esc(t.foot.games)}</h2>${GAMES.map((g) => `<a href="${to(g.href)}">${esc(g.name[lang])}</a>`).join('')}</nav>
  <nav><h2>${esc(t.foot.guides)}</h2>${GUIDES.map(([href, label]) => `<a href="${to(href)}">${esc(label[lang])}</a>`).join('')}</nav>
  <nav><h2>Menduch</h2><a href="${to('/acerca/')}">${esc(t.foot.about)}</a><a href="${to('/rankings')}">${esc(t.foot.rankings)}</a><a href="${to('/publicidad-en-los-juegos/')}">${esc(t.ads.title)}</a></nav>
</div></footer>`;

  const publisher = {
    '@type': 'Organization',
    '@id': MALKA,
    name: 'MalkaDigital',
    url: 'https://malkadigital.com/',
  };
  const website = {
    '@type': 'WebSite',
    '@id': `${SITE}${to('/')}#website`,
    url: `${SITE}${to('/')}`,
    name: 'Menduch',
    inLanguage: lang === 'en' ? 'en' : 'es-AR',
    publisher: { '@id': MALKA },
  };
  const videoGame = (g: (typeof GAMES)[number]) => ({
    '@type': ['VideoGame', 'WebApplication'],
    '@id': `${SITE}${to(g.href)}#game`,
    name: g.name[lang],
    url: `${SITE}${to(g.href)}`,
    description: g.text[lang],
    genre: g.genre[lang],
    image: `${SITE}${to(g.image)}`,
    gamePlatform: lang === 'en' ? 'Web browser' : 'Navegador web',
    applicationCategory: 'GameApplication',
    operatingSystem: lang === 'en' ? 'Any with a web browser' : 'Cualquiera con navegador web',
    inLanguage: lang === 'en' ? 'en' : 'es-AR',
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
        name: t.home.games,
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
          { '@type': 'ListItem', position: 1, name: 'Menduch', item: `${SITE}${to('/')}` },
          { '@type': 'ListItem', position: 2, name: 'Truco', item: `${SITE}${to('/truco')}` },
        ],
      },
    ]);

  return {
    'home-data': homeData,
    'truco-data': trucoData,
    'home-body': homeBody,
    'truco-body': trucoBody,
    footer,
  };
}

/** Fills the `<!--part:name-->` marks of index.html or en.html. An unknown name stops the build. */
export function fillShell(html: string): string {
  const parts = partsIn(html.includes('<html lang="en">') ? 'en' : 'es');
  return html.replace(/<!--part:([\w-]+)-->/g, (_mark, name: string) => {
    const part = parts[name];
    if (!part) throw new Error(`The shell asks for an unknown part: ${name}`);
    return part();
  });
}
