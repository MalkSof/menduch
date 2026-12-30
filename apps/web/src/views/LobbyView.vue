<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import type { Playbook } from '@menduch/engines';
import Briefing from '../components/Briefing.vue';
import PongPromo from '../components/PongPromo.vue';
import RacePromo from '../components/RacePromo.vue';
import TrucoCard from '../components/TrucoCard.vue';
import { api } from '../lib/api';
import { malkaUrl } from '../lib/malka';
import type { RoomDTO } from '../lib/types';
import { useSession } from '../stores/session';

const { t } = useI18n();
const steps = computed(() =>
  [0, 1, 2].map((i) => ({
    title: t(`app.how.${i}.title`),
    text: t(`app.how.${i}.text`),
  })),
);
const about = computed(() =>
  [0, 1, 2, 3, 4].map((i) => ({
    title: t(`app.about.blocks.${i}.title`),
    text: t(`app.about.blocks.${i}.text`),
  })),
);
const faq = computed(() =>
  [0, 1, 2, 3].map((i) => ({ q: t(`app.about.faq.${i}.q`), a: t(`app.about.faq.${i}.a`) })),
);
/** The guides are static pages in Spanish (apps/web/public). */
const guides = [
  ['/como-jugar-al-truco/', 'Cómo jugar al truco'],
  ['/valor-de-las-cartas-del-truco/', 'Valor de las cartas del truco'],
  ['/como-se-cuenta-el-envido/', 'Cómo se cuenta el envido'],
  ['/truco-con-inteligencia-artificial/', 'Truco con inteligencia artificial'],
  ['/truco-con-chatgpt-y-claude/', 'Truco con ChatGPT o Claude'],
  ['/vuelta-portena/', 'Carreras: Vuelta Porteña'],
  ['/juego-de-carreras-buenos-aires/', 'Juego de carreras por Buenos Aires'],
  ['/buenos-aires-en-3d/', 'Cómo hicimos Buenos Aires en 3D'],
] as const;
const adsWhatsapp =
  'https://wa.me/5491169014504?text=Hola%20MalkaDigital%2C%20vengo%20de%20Menduch%20y%20quiero%20publicitar%20mi%20negocio%20en%20Vuelta%20Porte%C3%B1a.';
const session = useSession();
const router = useRouter();

const rooms = ref<RoomDTO[]>([]);
const error = ref('');
const form = reactive({
  gameId: 'truco' as 'truco' | 'chess',
  seats: 2,
  targetScore: 15,
  flor: false,
  reveal: true,
  minutes: 5,
  private: false,
});
const busy = ref(false);

const seatOptions = computed(() => (form.gameId === 'truco' ? [2, 4] : [2]));

async function load() {
  rooms.value = await api<RoomDTO[]>('/api/rooms');
}

const starting = ref(false);
const briefing = ref(false);
/**
 * "Jugar ahora": after the briefing, a guest session if needed, a private table
 * where the house AI plays your seat with your game plan against a rival AI.
 */
async function playNow(playbook: Playbook) {
  starting.value = true;
  error.value = '';
  try {
    await session.signInGuest();
    const rivals = ['chamuyero', 'picante', 'clasico'] as const;
    const personality = rivals[Math.floor(Math.random() * rivals.length)] ?? 'chamuyero';
    const room = await api<RoomDTO>('/api/rooms', {
      body: {
        gameId: 'truco',
        name: t('app.playNowRoom'),
        seats: 2,
        visibility: 'private',
        config: { targetScore: 15 },
      },
    });
    await api(`/api/rooms/${room.id}/join`, { body: { seat: 0 } });
    await api(`/api/rooms/${room.id}/seats/0/house`, { body: { playbook } });
    await api(`/api/rooms/${room.id}/bot`, { body: { seat: 1 } });
    await api(`/api/rooms/${room.id}/seats/1/personality`, { body: { personality } });
    await api(`/api/rooms/${room.id}/start`, { method: 'POST', body: {} });
    await router.push(`/r/${room.id}`);
  } catch (err) {
    error.value = err instanceof Error ? err.message : t('errors.generic');
  } finally {
    starting.value = false;
  }
}

async function create() {
  busy.value = true;
  error.value = '';
  try {
    const config =
      form.gameId === 'truco'
        ? { targetScore: form.targetScore, flor: form.flor, revealHands: form.reveal }
        : { initialTimeMs: form.minutes * 60_000, incrementMs: 2000 };
    const room = await api<RoomDTO>('/api/rooms', {
      body: {
        gameId: form.gameId,
        seats: form.gameId === 'truco' ? form.seats : 2,
        visibility: form.private ? 'private' : 'public',
        config,
      },
    });
    await router.push(`/r/${room.id}`);
  } catch (err) {
    error.value = err instanceof Error ? err.message : t('errors.generic');
  } finally {
    busy.value = false;
  }
}

const occupied = (r: RoomDTO) => r.seats.filter((s) => s.user).length;

onMounted(() => {
  void load();
});
</script>

<template>
  <RacePromo><PongPromo /></RacePromo>
  <div id="truco" class="mx-auto max-w-7xl scroll-mt-16 px-4 py-14">
    <Briefing
      v-if="briefing"
      :busy="starting"
      :error="error"
      @start="playNow"
      @close="briefing = false"
    />
    <!-- index.html repeats this hero and the "about" text for readers that do not run scripts. -->
    <section
      class="hero-felt relative mb-10 overflow-hidden rounded-3xl px-5 py-8 md:px-12 md:py-10"
    >
      <div class="relative z-10 max-w-xl">
        <h2>
          <span class="mb-3 block text-sm font-semibold tracking-[0.3em] text-amber-300 uppercase">
            {{ t('app.kicker') }}
          </span>
          <span class="font-display block text-4xl leading-[1.05] font-black md:text-6xl">
            {{ t('app.tagline') }}
          </span>
        </h2>
        <p class="mt-4 text-lg text-emerald-50/80">{{ t('app.subtitle') }}</p>
        <div class="mt-6 flex flex-wrap items-center gap-3">
          <button class="play-now font-display" :disabled="starting" @click="briefing = true">
            ▶ {{ t('app.playNow') }}
          </button>
          <span class="text-sm text-emerald-50/70">{{ t('app.playNowHint') }}</span>
        </div>
      </div>
      <div class="pointer-events-none absolute top-1/2 right-10 hidden -translate-y-1/2 md:flex">
        <div
          v-for="(c, i) in ['1-espada', '1-basto', '7-espada', '7-oro']"
          :key="c"
          class="-ml-10 first:ml-0"
          :style="{
            transform: `rotate(${(i - 1.5) * 12}deg) translateY(${Math.abs(i - 1.5) * 14}px)`,
          }"
        >
          <TrucoCard :card="c" size="lg" />
        </div>
      </div>
    </section>

    <section class="mb-10">
      <h2 class="font-display mb-4 text-2xl font-bold">{{ t('app.howTitle') }}</h2>
      <ol class="grid gap-4 md:grid-cols-3">
        <li v-for="(step, i) in steps" :key="i" class="panel relative overflow-hidden p-5">
          <span class="font-display absolute -top-3 -right-1 text-8xl font-black text-white/5">{{
            i + 1
          }}</span>
          <h3 class="font-display text-lg font-bold">{{ step.title }}</h3>
          <p class="mt-1 text-sm text-stone-400">{{ step.text }}</p>
        </li>
      </ol>
    </section>

    <div class="grid gap-8 lg:grid-cols-[22rem_1fr]">
      <section class="panel h-fit p-5">
        <h2 class="mb-4 text-lg font-semibold">{{ t('lobby.create') }}</h2>
        <p v-if="!session.loggedIn" class="text-sm text-stone-400">
          {{ t('lobby.needLogin') }}
          <RouterLink to="/login?next=/" class="text-amber-300 hover:underline">{{
            t('nav.login')
          }}</RouterLink>
        </p>
        <form v-else class="space-y-4" @submit.prevent="create">
          <div>
            <span class="label">{{ t('lobby.game') }}</span>
            <div class="grid grid-cols-2 gap-2">
              <button
                v-for="g in ['truco', 'chess'] as const"
                :key="g"
                type="button"
                class="rounded-lg px-3 py-3 text-sm font-semibold ring-1 transition"
                :class="
                  form.gameId === g
                    ? 'bg-amber-400 text-stone-950 ring-amber-300'
                    : 'bg-white/5 ring-white/10 hover:bg-white/10'
                "
                @click="form.gameId = g"
              >
                {{ g === 'truco' ? '🃏' : '♟️' }} {{ t(`games.${g}`) }}
              </button>
            </div>
          </div>
          <template v-if="form.gameId === 'truco'">
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="label" for="seats">{{ t('lobby.players') }}</label>
                <select id="seats" v-model.number="form.seats" class="input">
                  <option v-for="n in seatOptions" :key="n" :value="n">
                    {{ n === 2 ? '1 vs 1' : '2 vs 2' }}
                  </option>
                </select>
              </div>
              <div>
                <label class="label" for="target">{{ t('lobby.target') }}</label>
                <select id="target" v-model.number="form.targetScore" class="input">
                  <option :value="15">{{ t('lobby.points', { n: 15 }) }}</option>
                  <option :value="30">{{ t('lobby.points', { n: 30 }) }}</option>
                </select>
              </div>
            </div>
            <label class="flex items-center gap-2 text-sm">
              <input v-model="form.flor" type="checkbox" class="accent-amber-400" />
              {{ t('lobby.flor') }}
            </label>
            <label class="flex items-start gap-2 text-sm">
              <input v-model="form.reveal" type="checkbox" class="mt-0.5 accent-amber-400" />
              <span>👁️ {{ t('reveal.option') }}</span>
            </label>
          </template>

          <div v-else>
            <label class="label" for="minutes">{{ t('lobby.timeControl') }}</label>
            <select id="minutes" v-model.number="form.minutes" class="input">
              <option v-for="n in [1, 3, 5, 10, 30]" :key="n" :value="n">
                {{ t('lobby.minutes', { n }) }}
              </option>
            </select>
          </div>
          <label class="flex items-center gap-2 text-sm">
            <input v-model="form.private" type="checkbox" class="accent-amber-400" />
            {{ t('lobby.private') }}
          </label>
          <p v-if="error" class="text-sm text-rose-300">{{ error }}</p>
          <button class="btn-primary w-full" :disabled="busy">{{ t('lobby.create') }}</button>
        </form>
      </section>

      <section>
        <div class="mb-4 flex items-center justify-between">
          <h2 class="text-lg font-semibold">{{ t('lobby.publicRooms') }}</h2>
          <button class="btn-ghost !px-3 !py-1.5 text-xs" @click="load">↻</button>
        </div>
        <p v-if="rooms.length === 0" class="panel p-8 text-center text-stone-400">
          {{ t('lobby.empty') }}
        </p>
        <ul class="grid gap-3 md:grid-cols-2">
          <li v-for="r in rooms" :key="r.id" class="panel flex items-center gap-4 p-4">
            <div
              class="felt flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl"
            >
              {{ r.gameId === 'truco' ? '🃏' : '♟️' }}
            </div>
            <div class="min-w-0 flex-1">
              <p class="truncate font-semibold">{{ r.name }}</p>
              <p class="text-xs text-stone-400">
                {{ t(`games.${r.gameId}`) }} · {{ occupied(r) }}/{{ r.seatCount }} ·
                <span :class="r.status === 'playing' ? 'text-emerald-300' : 'text-amber-300'">
                  {{ t(`room.status.${r.status}`) }}
                </span>
              </p>
            </div>
            <RouterLink :to="`/r/${r.id}`" class="btn-ghost !py-1.5">
              {{ r.status === 'lobby' ? t('lobby.enter') : t('lobby.watch') }}
            </RouterLink>
          </li>
        </ul>
      </section>
    </div>

    <section class="race-ads mt-14">
      <img
        src="/assets/portada-2/cartel.webp"
        :alt="t('race.adsAlt')"
        width="800"
        height="480"
        loading="lazy"
      />
      <div>
        <h2>{{ t('race.adsTitle') }}</h2>
        <p>{{ t('race.adsText') }}</p>
        <p class="race-cta">
          <a class="race-go" :href="adsWhatsapp" target="_blank" rel="noopener">{{
            t('race.adsCta')
          }}</a>
          <a class="race-alt" href="tel:+541149175002">11 4917-5002</a>
        </p>
      </div>
    </section>

    <section class="mt-14">
      <h2 class="font-display mb-4 text-2xl font-bold">{{ t('app.about.title') }}</h2>
      <div class="grid gap-4 md:grid-cols-2">
        <article v-for="(block, i) in about" :key="i" class="panel p-5 md:last:col-span-2">
          <h3 class="font-display text-lg font-bold">{{ block.title }}</h3>
          <p class="mt-1 text-sm text-stone-300">{{ block.text }}</p>
        </article>
      </div>
      <h2 class="font-display mt-10 mb-3 text-xl font-bold">{{ t('app.about.faqTitle') }}</h2>
      <dl class="grid gap-x-8 gap-y-3 text-sm md:grid-cols-2">
        <div v-for="(item, i) in faq" :key="i">
          <dt class="font-semibold text-stone-100">{{ item.q }}</dt>
          <dd class="text-stone-400">{{ item.a }}</dd>
        </div>
      </dl>
      <p class="mt-8 flex flex-wrap items-center gap-x-4 text-sm text-stone-400">
        <span>{{ t('app.about.guides') }}</span>
        <a
          v-for="[href, label] in guides"
          :key="href"
          :href="href"
          class="inline-block py-1.5 text-amber-300 hover:underline"
          >{{ label }}</a
        >
        <RouterLink to="/rankings" class="inline-block py-1.5 text-amber-300 hover:underline">
          {{ t('nav.rankings') }}
        </RouterLink>
      </p>
    </section>

    <aside
      class="malka mt-12 flex flex-col items-start gap-4 rounded-2xl p-6 md:flex-row md:items-center"
    >
      <div class="flex-1">
        <p class="font-display text-lg font-bold text-stone-100">{{ t('malka.lobbyTitle') }}</p>
        <p class="mt-1 max-w-2xl text-sm text-stone-400">{{ t('malka.lobbyText') }}</p>
      </div>
      <a :href="malkaUrl('lobby')" target="_blank" rel="noopener" class="btn-ghost shrink-0">
        {{ t('malka.lobbyCta') }} →
      </a>
    </aside>
  </div>
</template>

<style scoped>
.malka {
  background: linear-gradient(120deg, rgb(28 25 23 / 0.9), rgb(20 83 45 / 0.25));
  border: 1px solid rgb(255 255 255 / 0.06);
}
</style>
