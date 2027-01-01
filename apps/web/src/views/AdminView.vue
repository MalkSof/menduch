<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import AdminBars from '../components/AdminBars.vue';
import { toSpanish } from '../en/addresses';
import { GAMES, GUIDES } from '../games';
import { api, ApiError } from '../lib/api';

/** Mirrors StatsReport in apps/server/src/services/stats.ts. */
interface StatsDay {
  day: string;
  visitors: number;
  players: number;
  matches: number;
  signups: number;
}
interface StatsGame {
  id: string;
  opened: number | null;
  players: number;
  finished: number;
  matches: number;
  withFriends: number;
  daresSent: number;
  daresOpened: number;
  videos: number;
  videosShared: number;
  opinions: Record<string, number>;
}
interface StatsReport {
  timeZone: string;
  days: StatsDay[];
  previous: Omit<StatsDay, 'day'>;
  games: StatsGame[];
  playsSince: string | null;
  pages: { path: string; views: number; visitors: number }[];
  sources: { source: string; visitors: number; players: number }[];
  race: { path: string; times: number; visitors: number }[];
  ads: { place: string; clicks: number; visitors: number }[];
  totals: { accounts: number; guests: number; matches: number };
}

const { t, te, locale } = useI18n();
const range = ref(7);
const report = ref<StatsReport | null>(null);
const forbidden = ref(false);
const error = ref('');

watch(
  range,
  async (days) => {
    error.value = '';
    try {
      const fresh = await api<StatsReport>(`/api/admin/stats?days=${days}`);
      // Another range may have been chosen while this one was on its way.
      if (days === range.value) report.value = fresh;
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) forbidden.value = true;
      else error.value = err instanceof Error ? err.message : t('errors.generic');
    }
  },
  { immediate: true },
);

const lang = computed(() => (locale.value === 'en' ? 'en' : 'es'));
const num = (n: number) => n.toLocaleString(lang.value === 'en' ? 'en-US' : 'es-AR');
/** `2026-12-06` as `06/12`. */
const shortDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
const count = (key: string, n: number) => t(`admin.${key}`, { n: num(n) }, n);

/** Days shown, from the report itself so that the words never run ahead of the numbers. */
const shownDays = computed(() => report.value?.days.length ?? range.value);
const sum = (key: Exclude<keyof StatsDay, 'day'>) =>
  (report.value?.days ?? []).reduce((total, d) => total + d[key], 0);

/** Most games started counting matches later than visits: before that there is nothing to compare. */
const playsAreNew = computed(() => {
  const r = report.value;
  const first = r?.days[0]?.day;
  if (!r || !first) return false;
  if (!r.playsSince) return true;
  const before = new Date(`${first}T12:00:00Z`);
  before.setUTCDate(before.getUTCDate() - r.days.length);
  return r.playsSince > before.toISOString().slice(0, 10);
});
const cards = computed(() =>
  (['visitors', 'players', 'matches', 'signups'] as const).map((key) => {
    const comparable = key === 'visitors' || key === 'signups' || !playsAreNew.value;
    return {
      key,
      value: num(sum(key)),
      before: comparable ? num(report.value?.previous[key] ?? 0) : null,
    };
  }),
);

/** Every game of the home page, the most played first. Truco and chess share a card there. */
const games = computed(() => {
  const names = [
    ...GAMES.filter((g) => g.href.endsWith('/')).map((g) => ({ id: g.id, name: g.name })),
    { id: 'truco', name: { es: 'Truco', en: 'Truco' } },
    { id: 'chess', name: { es: 'Ajedrez', en: 'Chess' } },
  ];
  const none = {
    opened: 0,
    players: 0,
    finished: 0,
    matches: 0,
    withFriends: 0,
    daresSent: 0,
    daresOpened: 0,
    videos: 0,
    videosShared: 0,
    opinions: {},
  };
  const rows = names.map(({ id, name }) => {
    const row = report.value?.games.find((g) => g.id === id);
    const table = id === 'truco' || id === 'chess';
    return {
      ...none,
      ...row,
      id,
      name: name[lang.value],
      opened: table ? null : (row?.opened ?? 0),
    };
  });
  const top = Math.max(1, ...rows.map((g) => g.players));
  return rows
    .map((g) => ({ ...g, share: (g.players / top) * 100 }))
    .toSorted((a, b) => b.players - a.players || (b.opened ?? 0) - (a.opened ?? 0));
});
const favourite = computed(() => (games.value[0]?.players ? games.value[0] : null));

const bars = (key: 'visitors' | 'players') =>
  (report.value?.days ?? []).map((d) => ({
    key: d.day,
    label: shortDay(d.day),
    value: d[key],
  }));

const SOURCES: Record<string, string> = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  whatsapp: 'WhatsApp',
  youtube: 'YouTube',
  x: 'X (Twitter)',
  facebook: 'Facebook',
  google: 'Google',
};
const sourceName = (s: string) => (s ? (SOURCES[s] ?? s) : t('admin.direct'));

const APP_PAGES: Record<string, string> = {
  '/': 'home',
  '/truco': 'tables',
  '/r/*': 'table',
  '/i/*': 'invite',
  '/m/*/replay': 'replay',
  '/rankings': 'rankings',
  '/login': 'login',
  '/agents': 'agents',
  '/consent': 'consent',
  '/admin': 'admin',
  '(otra)': 'other',
};
/** The name of a page as people know it; its address when it has none. */
function pageName(path: string): string {
  const app = APP_PAGES[path];
  if (app) return t(`admin.pageNames.${app}`);
  const spanish = toSpanish(path);
  if (spanish) return `${pageName(spanish)} (${t('admin.inEnglish')})`;
  const game = GAMES.find((g) => g.href === path);
  return game?.name[lang.value] ?? GUIDES.find(([href]) => href === path)?.[1][lang.value] ?? path;
}
const adPlace = (place: string) =>
  te(`admin.ads.places.${place}`) ? t(`admin.ads.places.${place}`) : pageName(`/${place}/`);

/** What players answered at the end of a match, only the answers that somebody gave. */
const OPINIONS = [
  'opina-bien',
  'opina-maso',
  'opina-mal',
  'pide-facil',
  'pide-dificil',
  'pide-explicar',
  'pide-andar',
  'pide-mas',
  'pide-nada',
];
const opinionsOf = (g: { opinions: Record<string, number> }) =>
  OPINIONS.flatMap((id) => {
    const n = g.opinions[id] ?? 0;
    return n ? [{ id, n, label: t(`admin.games.opinions.${id}`) }] : [];
  });

/** The racing game step by step, in the order people take them. */
const RACE_STEPS = [
  ['', 'opened'],
  ['listo', 'loaded'],
  ['carrera', 'raced'],
  ['cuarto', 'quarter'],
  ['mitad', 'half'],
  ['tres-cuartos', 'threeQuarters'],
  ['llegada', 'finished'],
  ['otra-carrera', 'again'],
  ['se-fue-cargando', 'leftLoading'],
  ['se-fue-corriendo', 'leftRacing'],
  ['salio-al-menu', 'leftToMenu'],
  ['compartir', 'shared'],
  ['reto-abierto', 'dareOpened'],
  ['reto-corrido', 'dareRaced'],
  ['anotado', 'signed'],
  ['barrio-elegido', 'barrio'],
  ['barrio-compartido', 'barrioShared'],
  ['carrera-con-amigos', 'friends'],
  ['carrera-invitado', 'friendsGuest'],
  ['desafio-del-dia', 'daily'],
  ['video', 'video'],
  ['foto', 'photo'],
  ['taller', 'paint'],
  ['contra-record', 'recordDuel'],
  ['instalar', 'install'],
  ['celu-fluido', 'smooth'],
  ['celu-justo', 'fair'],
  ['celu-trabado', 'choppy'],
  ['publicitar', 'advertise'],
] as const;
const raceSteps = computed(() =>
  RACE_STEPS.map(([step, label]) => ({
    step,
    label: t(`admin.race.${label}`),
    visitors: report.value?.race.find((r) => r.path === `/vuelta-portena/${step}`)?.visitors ?? 0,
  })),
);
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-6 px-4 py-10">
    <p v-if="forbidden" class="panel p-8 text-center text-stone-400">{{ t('admin.forbidden') }}</p>
    <template v-else>
      <header class="space-y-4">
        <h1 class="font-display text-3xl font-bold">{{ t('admin.title') }}</h1>
        <div class="inline-flex flex-wrap gap-1 rounded-lg bg-white/5 p-1">
          <button
            v-for="n in [1, 7, 30, 90]"
            :key="n"
            class="rounded-md px-4 py-2"
            :class="range === n ? 'bg-amber-400 font-semibold text-stone-950' : 'text-stone-300'"
            :aria-pressed="range === n"
            @click="range = n"
          >
            {{ n === 1 ? t('admin.today') : t('admin.range', { n }) }}
          </button>
        </div>
      </header>
      <p v-if="error" class="text-sm text-rose-300">{{ error }}</p>

      <template v-if="report">
        <div class="grid grid-cols-2 gap-4 md:grid-cols-4">
          <section v-for="c in cards" :key="c.key" class="panel p-4">
            <h2 class="text-stone-300">{{ t(`admin.big.${c.key}`) }}</h2>
            <p class="font-display mt-1 text-4xl font-black text-amber-200">{{ c.value }}</p>
            <p v-if="c.before !== null" class="mt-1 text-sm text-stone-400">
              {{
                shownDays === 1
                  ? t('admin.yesterday', { n: c.before })
                  : t('admin.before', { days: shownDays, n: c.before })
              }}
            </p>
          </section>
        </div>

        <section class="panel p-5">
          <h2 class="text-xl font-semibold">{{ t('admin.games.title') }}</h2>
          <p class="mt-1 text-stone-300">
            {{
              favourite
                ? t('admin.games.favourite', {
                    game: favourite.name,
                    people: count('people', favourite.players),
                  })
                : t('admin.games.nobody')
            }}
          </p>
          <ul class="mt-5 space-y-5">
            <li v-for="g in games" :key="g.id">
              <div class="flex items-baseline justify-between gap-4">
                <h3 class="font-semibold">{{ g.name }}</h3>
                <span>{{ count('games.played', g.players) }}</span>
              </div>
              <div class="mt-1.5 h-2.5 rounded-full bg-white/5" aria-hidden="true">
                <div class="h-full rounded-full bg-amber-400" :style="{ width: `${g.share}%` }" />
              </div>
              <p class="mt-1.5 flex flex-wrap gap-x-4 text-sm text-stone-400">
                <span v-if="g.opened !== null">{{ count('games.opened', g.opened) }}</span>
                <template v-if="g.players">
                  <span>{{
                    t(
                      'admin.games.matches',
                      { n: num(g.matches), friends: num(g.withFriends) },
                      g.matches,
                    )
                  }}</span>
                  <span>{{ count('games.finished', g.finished) }}</span>
                </template>
                <span v-if="g.daresSent || g.daresOpened">{{
                  t(
                    'admin.games.dares',
                    { n: num(g.daresSent), opened: num(g.daresOpened) },
                    g.daresSent,
                  )
                }}</span>
                <span v-if="g.videos">{{
                  t(
                    'admin.games.videos',
                    { n: num(g.videos), shared: num(g.videosShared) },
                    g.videos,
                  )
                }}</span>
              </p>
              <p
                v-if="opinionsOf(g).length"
                class="mt-1 flex flex-wrap gap-x-4 text-sm text-stone-300"
              >
                <span v-for="o in opinionsOf(g)" :key="o.id">{{ o.label }}: {{ num(o.n) }}</span>
              </p>
            </li>
          </ul>
          <p v-if="playsAreNew" class="mt-5 text-sm text-stone-300">
            {{
              report.playsSince
                ? t('admin.games.since', { day: shortDay(report.playsSince) })
                : t('admin.games.notYet')
            }}
          </p>
        </section>

        <section v-if="report.days.length > 1" class="panel space-y-6 p-5">
          <h2 class="text-xl font-semibold">{{ t('admin.byDay') }}</h2>
          <div class="grid gap-8 md:grid-cols-2">
            <AdminBars
              :title="t('admin.cards.visitors')"
              :days="bars('visitors')"
              :say="(n) => count('people', n)"
            />
            <AdminBars
              :title="t('admin.cards.players')"
              :days="bars('players')"
              :say="(n) => count('people', n)"
            />
          </div>
          <details>
            <summary class="cursor-pointer text-stone-300">{{ t('admin.table') }}</summary>
            <table class="mt-3 w-full text-sm">
              <thead class="text-left text-stone-400">
                <tr>
                  <th class="py-1.5">{{ t('admin.day') }}</th>
                  <th class="pl-2 text-right">{{ t('admin.cards.visitors') }}</th>
                  <th class="pl-2 text-right">{{ t('admin.cards.players') }}</th>
                  <th class="pl-2 text-right">{{ t('admin.cards.matches') }}</th>
                  <th class="pl-2 text-right">{{ t('admin.cards.signups') }}</th>
                </tr>
              </thead>
              <tbody class="tabular-nums">
                <tr
                  v-for="d in report.days.toReversed()"
                  :key="d.day"
                  class="border-t border-white/5"
                >
                  <td class="py-1.5">{{ shortDay(d.day) }}</td>
                  <td class="text-right">{{ num(d.visitors) }}</td>
                  <td class="text-right">{{ num(d.players) }}</td>
                  <td class="text-right">{{ num(d.matches) }}</td>
                  <td class="text-right">{{ num(d.signups) }}</td>
                </tr>
              </tbody>
            </table>
          </details>
        </section>

        <div class="grid gap-6 md:grid-cols-2">
          <section class="panel p-5">
            <h2 class="text-xl font-semibold">{{ t('admin.sources') }}</h2>
            <p class="mb-3 text-sm text-stone-400">{{ t('admin.sourcesIntro') }}</p>
            <p v-if="!report.sources.length" class="text-stone-400">{{ t('admin.none') }}</p>
            <table v-else class="w-full">
              <thead class="text-left text-sm text-stone-400">
                <tr>
                  <th>{{ t('admin.source') }}</th>
                  <th class="pl-2 text-right">{{ t('admin.cards.visitors') }}</th>
                  <th class="pl-2 text-right">{{ t('admin.cards.players') }}</th>
                </tr>
              </thead>
              <tbody class="tabular-nums">
                <tr v-for="s in report.sources" :key="s.source" class="border-t border-white/5">
                  <td class="py-1.5 break-all">{{ sourceName(s.source) }}</td>
                  <td class="text-right">{{ num(s.visitors) }}</td>
                  <td class="text-right">{{ num(s.players) }}</td>
                </tr>
              </tbody>
            </table>
          </section>
          <section class="panel p-5">
            <h2 class="text-xl font-semibold">{{ t('admin.ads.title') }}</h2>
            <p class="mb-3 text-sm text-stone-400">{{ t('admin.ads.intro') }}</p>
            <p v-if="!report.ads.length" class="text-stone-400">{{ t('admin.ads.none') }}</p>
            <table v-else class="w-full">
              <thead class="text-left text-sm text-stone-400">
                <tr>
                  <th>{{ t('admin.ads.place') }}</th>
                  <th class="pl-2 text-right">{{ t('admin.ads.clicks') }}</th>
                </tr>
              </thead>
              <tbody class="tabular-nums">
                <tr v-for="a in report.ads" :key="a.place" class="border-t border-white/5">
                  <td class="py-1.5">{{ adPlace(a.place) }}</td>
                  <td class="text-right">{{ num(a.clicks) }}</td>
                </tr>
              </tbody>
            </table>
          </section>
        </div>

        <details class="panel p-5">
          <summary class="cursor-pointer font-semibold">{{ t('admin.pages') }}</summary>
          <p v-if="!report.pages.length" class="mt-3 text-stone-400">{{ t('admin.none') }}</p>
          <table v-else class="mt-3 w-full">
            <tbody class="tabular-nums">
              <tr v-for="p in report.pages" :key="p.path" class="border-t border-white/5">
                <td class="py-1.5 break-all">{{ pageName(p.path) }}</td>
                <td class="pl-2 text-right whitespace-nowrap">{{ count('people', p.visitors) }}</td>
              </tr>
            </tbody>
          </table>
        </details>

        <details class="panel p-5">
          <summary class="cursor-pointer font-semibold">{{ t('admin.race.title') }}</summary>
          <table class="mt-3 w-full">
            <tbody class="tabular-nums">
              <tr v-for="s in raceSteps" :key="s.step" class="border-t border-white/5">
                <td class="py-1.5">{{ s.label }}</td>
                <td class="pl-2 text-right whitespace-nowrap">{{ count('people', s.visitors) }}</td>
              </tr>
            </tbody>
          </table>
        </details>

        <details class="panel p-5">
          <summary class="cursor-pointer font-semibold">{{ t('admin.how.title') }}</summary>
          <ul class="mt-3 list-disc space-y-2 pl-5 text-stone-300">
            <li v-for="n in 5" :key="n">{{ t(`admin.how.${n}`) }}</li>
          </ul>
          <p class="mt-4 text-stone-300">
            {{
              t('admin.allTime', {
                accounts: num(report.totals.accounts),
                guests: num(report.totals.guests),
                matches: num(report.totals.matches),
              })
            }}
          </p>
        </details>
      </template>
    </template>
  </div>
</template>
