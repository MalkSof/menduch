<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { api, ApiError } from '../lib/api';

/** Mirrors StatsReport in apps/server/src/services/stats.ts. */
interface StatsDay {
  day: string;
  views: number;
  visitors: number;
  guests: number;
  signups: number;
  matches: number;
  finished: number;
  players: number;
}
interface StatsReport {
  timeZone: string;
  days: StatsDay[];
  pages: { path: string; views: number; visitors: number }[];
  referrers: { referrer: string; visitors: number }[];
  race: { path: string; times: number; visitors: number }[];
  ads: { place: string; clicks: number; visitors: number }[];
  raceSources: { source: string; opened: number; raced: number; finished: number }[];
  totals: { accounts: number; guests: number; matches: number };
}

const { t, te } = useI18n();
const range = ref(30);
const report = ref<StatsReport | null>(null);
const forbidden = ref(false);
const error = ref('');

watch(
  range,
  async (days) => {
    error.value = '';
    try {
      report.value = await api<StatsReport>(`/api/admin/stats?days=${days}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) forbidden.value = true;
      else error.value = err instanceof Error ? err.message : t('errors.generic');
    }
  },
  { immediate: true },
);

/** Newest day first: today is what the owner looks at. */
const days = computed(() => report.value?.days.toReversed() ?? []);
const today = computed(() => days.value[0]);
const sum = (key: Exclude<keyof StatsDay, 'day'>) =>
  days.value.reduce((total, d) => total + d[key], 0);
const cards = computed(() => [
  { label: t('admin.views'), today: today.value?.views ?? 0, period: sum('views') },
  { label: t('admin.visitors'), today: today.value?.visitors ?? 0, period: sum('visitors') },
  { label: t('admin.matches'), today: today.value?.matches ?? 0, period: sum('matches') },
  { label: t('admin.guests'), today: today.value?.guests ?? 0, period: sum('guests') },
]);
const hasData = computed(() =>
  days.value.some((d) => d.views > 0 || d.matches > 0 || d.guests > 0),
);

/** The steps in the order people take them; from `left` on, where they leave and what else they do. */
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

/** The racing game step by step, each one against the people who opened it. */
const raceSteps = computed(() => {
  const rows = report.value?.race ?? [];
  const opened = rows[0]?.visitors ?? 0;
  return RACE_STEPS.map(([step, label]) => {
    const row = rows.find((r) => r.path === `/vuelta-portena/${step}`);
    return { path: step, times: row?.times ?? 0, visitors: row?.visitors ?? 0, label };
  }).map((row) => ({
    ...row,
    label: t(`admin.race.${row.label}`),
    share: opened ? Math.min(100, Math.round((row.visitors / opened) * 100)) : 0,
  }));
});

/** Zeros fade out so the days with activity stand out; `strong` marks the two key columns. */
const tone = (n: number, strong = false) =>
  n === 0 ? 'text-stone-600' : strong ? 'text-amber-200' : '';

/** `2026-12-06` as `06/12`. */
const shortDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-6 px-4 py-10">
    <p v-if="forbidden" class="panel p-8 text-center text-stone-400">{{ t('admin.forbidden') }}</p>
    <template v-else>
      <header class="flex flex-wrap items-center gap-4">
        <h1 class="font-display text-3xl font-bold">{{ t('admin.title') }}</h1>
        <div class="flex gap-1 rounded-lg bg-white/5 p-1">
          <button
            v-for="n in [7, 30, 90]"
            :key="n"
            class="rounded-md px-3 py-1 text-sm"
            :class="range === n ? 'bg-amber-400 text-stone-950' : 'text-stone-300'"
            @click="range = n"
          >
            {{ t('admin.range', { n }) }}
          </button>
        </div>
      </header>
      <p class="text-sm text-stone-400">{{ t('admin.intro') }}</p>
      <p v-if="error" class="text-sm text-rose-300">{{ error }}</p>

      <template v-if="report">
        <div class="grid grid-cols-2 gap-4 md:grid-cols-4">
          <section v-for="card in cards" :key="card.label" class="panel p-4">
            <h2 class="text-xs font-medium tracking-wide text-stone-400 uppercase">
              {{ card.label }}
            </h2>
            <p class="font-display mt-1 text-3xl font-black text-amber-200">{{ card.today }}</p>
            <p class="text-xs text-stone-400">{{ t('admin.today') }}</p>
            <p class="mt-2 text-sm text-stone-300">
              {{ card.period }} <span class="text-stone-500">· {{ t('admin.period') }}</span>
            </p>
          </section>
        </div>
        <p class="text-sm text-stone-400">
          {{ t('admin.allTime') }}: {{ report.totals.accounts }} {{ t('admin.accounts') }} ·
          {{ report.totals.guests }} {{ t('admin.guests') }} · {{ report.totals.matches }}
          {{ t('admin.matches') }}
        </p>

        <section class="panel p-5">
          <h2 class="font-semibold">{{ t('admin.race.title') }}</h2>
          <p class="mt-1 mb-4 text-sm text-stone-400">{{ t('admin.race.intro') }}</p>
          <ul class="space-y-3">
            <li v-for="s in raceSteps" :key="s.path" class="text-sm">
              <div class="flex justify-between gap-4">
                <span>{{ s.label }}</span>
                <span class="text-right text-stone-400">
                  <b class="text-amber-200">{{ s.visitors }}</b> · {{ s.share }}% ·
                  {{ t('admin.race.times', { n: s.times }) }}
                </span>
              </div>
              <div class="mt-1.5 h-2 rounded-full bg-white/5">
                <div class="h-2 rounded-full bg-amber-400" :style="{ width: `${s.share}%` }" />
              </div>
            </li>
          </ul>
          <h3 class="mt-6 mb-2 font-semibold">{{ t('admin.race.sources') }}</h3>
          <p v-if="!report.raceSources.length" class="text-sm text-stone-400">
            {{ t('admin.none') }}
          </p>
          <table v-else class="w-full text-sm">
            <thead class="text-left text-xs text-stone-400">
              <tr>
                <th>{{ t('admin.source') }}</th>
                <th class="pl-3 text-right">{{ t('admin.race.opened') }}</th>
                <th class="pl-3 text-right">{{ t('admin.race.raced') }}</th>
                <th class="pl-3 text-right">{{ t('admin.race.finished') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in report.raceSources" :key="s.source" class="border-t border-white/5">
                <td class="py-1.5 text-stone-300">{{ s.source || t('admin.race.direct') }}</td>
                <td class="text-right">{{ s.opened }}</td>
                <td class="text-right">{{ s.raced }}</td>
                <td class="text-right">{{ s.finished }}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section class="panel overflow-x-auto p-5">
          <p v-if="!hasData" class="text-sm text-stone-400">{{ t('admin.none') }}</p>
          <table v-else class="w-full text-sm">
            <thead class="text-left text-xs text-stone-400">
              <tr>
                <th class="py-1.5">{{ t('admin.day') }}</th>
                <th class="text-right">{{ t('admin.views') }}</th>
                <th class="text-right">{{ t('admin.visitors') }}</th>
                <th class="text-right">{{ t('admin.guests') }}</th>
                <th class="text-right">{{ t('admin.signups') }}</th>
                <th class="text-right">{{ t('admin.matches') }}</th>
                <th class="text-right">{{ t('admin.finished') }}</th>
                <th class="text-right">{{ t('admin.players') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="d in days" :key="d.day" class="border-t border-white/5">
                <td class="py-1.5 font-mono text-stone-300">{{ shortDay(d.day) }}</td>
                <td class="text-right" :class="tone(d.views)">{{ d.views }}</td>
                <td class="text-right font-mono" :class="tone(d.visitors, true)">
                  {{ d.visitors }}
                </td>
                <td class="text-right" :class="tone(d.guests)">{{ d.guests }}</td>
                <td class="text-right" :class="tone(d.signups)">{{ d.signups }}</td>
                <td class="text-right font-mono" :class="tone(d.matches, true)">
                  {{ d.matches }}
                </td>
                <td class="text-right" :class="tone(d.finished)">{{ d.finished }}</td>
                <td class="text-right" :class="tone(d.players)">{{ d.players }}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section class="panel p-5">
          <h2 class="font-semibold">{{ t('admin.ads.title') }}</h2>
          <p class="mb-3 text-xs text-stone-400">{{ t('admin.ads.intro') }}</p>
          <p v-if="!report.ads.length" class="text-sm text-stone-400">{{ t('admin.none') }}</p>
          <table v-else class="w-full text-sm">
            <thead class="text-left text-xs text-stone-400">
              <tr>
                <th>{{ t('admin.ads.place') }}</th>
                <th class="text-right">{{ t('admin.visitors') }}</th>
                <th class="text-right">{{ t('admin.ads.clicks') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="a in report.ads" :key="a.place" class="border-t border-white/5">
                <td class="py-1.5 text-stone-300">
                  {{
                    te(`admin.ads.places.${a.place}`) ? t(`admin.ads.places.${a.place}`) : a.place
                  }}
                </td>
                <td class="text-right">{{ a.visitors }}</td>
                <td class="text-right">{{ a.clicks }}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <div class="grid gap-6 md:grid-cols-2">
          <section class="panel p-5">
            <h2 class="mb-3 font-semibold">{{ t('admin.pages') }}</h2>
            <p v-if="!report.pages.length" class="text-sm text-stone-400">{{ t('admin.none') }}</p>
            <table v-else class="w-full text-sm">
              <thead class="text-left text-xs text-stone-400">
                <tr>
                  <th>{{ t('admin.page') }}</th>
                  <th class="text-right">{{ t('admin.visitors') }}</th>
                  <th class="text-right">{{ t('admin.views') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="p in report.pages" :key="p.path" class="border-t border-white/5">
                  <td class="w-full max-w-0 truncate py-1.5 font-mono text-stone-300">
                    {{ p.path }}
                  </td>
                  <td class="text-right">{{ p.visitors }}</td>
                  <td class="text-right">{{ p.views }}</td>
                </tr>
              </tbody>
            </table>
          </section>
          <section class="panel p-5">
            <h2 class="mb-3 font-semibold">{{ t('admin.referrers') }}</h2>
            <p v-if="!report.referrers.length" class="text-sm text-stone-400">
              {{ t('admin.none') }}
            </p>
            <table v-else class="w-full text-sm">
              <thead class="text-left text-xs text-stone-400">
                <tr>
                  <th>{{ t('admin.source') }}</th>
                  <th class="text-right">{{ t('admin.visitors') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in report.referrers" :key="r.referrer" class="border-t border-white/5">
                  <td class="py-1.5 font-mono text-stone-300">{{ r.referrer }}</td>
                  <td class="text-right">{{ r.visitors }}</td>
                </tr>
              </tbody>
            </table>
          </section>
        </div>
      </template>
    </template>
  </div>
</template>
