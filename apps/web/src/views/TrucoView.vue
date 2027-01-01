<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import type { Playbook } from '@menduch/engines';
import Briefing from '../components/Briefing.vue';
import FaqList from '../components/FaqList.vue';
import TrucoCard from '../components/TrucoCard.vue';
import { api } from '../lib/api';
import { GOAL, keepDuel, mostToAllow, readDare, RIVALS } from '../lib/dare';
import { hit } from '../lib/hit';
import { inApp } from '../lib/in-app';
import { link } from '../lib/locale';
import type { RoomDTO } from '../lib/types';
import { useSession } from '../stores/session';

/** Truco (and chess) tables. home-html.ts repeats the texts for index.html. */
const { t } = useI18n();
const session = useSession();
const router = useRouter();

/** A friend's result, if the link carries one. */
const dare = readDare(useRoute().query);
const howToWin = computed(() => {
  if (!dare) return '';
  if (dare.mine < dare.theirs) return t('dare.justWin');
  const most = mostToAllow(dare);
  return most === null ? t('dare.perfect') : t('dare.goal', { goal: GOAL, most });
});

const rooms = ref<RoomDTO[]>([]);
const error = ref('');
const form = reactive({
  gameId: 'truco' as 'truco' | 'chess',
  seats: 2,
  targetScore: 15,
  flor: false,
  reveal: true,
  minutes: 10,
  private: true, // children play here: strangers come in only if the owner opens the table
});
const busy = ref(false);

const seatOptions = computed(() => (form.gameId === 'truco' ? [2, 4] : [2]));

async function load() {
  // Only the ones with a free seat: the rest are other people's games.
  rooms.value = (await api<RoomDTO[]>('/api/rooms')).filter((r) => r.status === 'lobby');
}

const starting = ref(false);
const briefing = ref(false);
/**
 * A private table against a rival AI, at once and as a guest if there is no session. Without a
 * playbook the visitor plays the cards; with one, the house AI plays their seat and they coach it.
 */
async function playNow(playbook?: Playbook) {
  starting.value = true;
  error.value = '';
  try {
    await session.signInGuest();
    // A dare is against the same player that the friend had.
    const rival = dare?.rival ?? Math.floor(Math.random() * RIVALS.length);
    const personality = RIVALS[rival] ?? 'chamuyero';
    const room = await api<RoomDTO>('/api/rooms', {
      body: {
        gameId: 'truco',
        name: t('trucoPage.roomName'),
        seats: 2,
        visibility: 'private',
        config: { targetScore: GOAL },
      },
    });
    if (!playbook) keepDuel(room.id, { rival, dare });
    await api(`/api/rooms/${room.id}/join`, { body: { seat: 0 } });
    if (playbook) await api(`/api/rooms/${room.id}/seats/0/house`, { body: { playbook } });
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

/** One tap: a private table with the usual rules, ready to send the link. */
function withFriend(gameId: 'truco' | 'chess') {
  Object.assign(form, { gameId, seats: 2, targetScore: 15, flor: false, reveal: true });
  Object.assign(form, { minutes: 10, private: true });
  return create();
}

async function create() {
  busy.value = true;
  error.value = '';
  try {
    await session.signInGuest();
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
    // Guests come to play, so they get a seat. Accounts choose: themselves or their agent.
    if (session.user?.isAnonymous) {
      await api(`/api/rooms/${room.id}/join`, { body: { seat: 0 } });
    }
    await router.push(`/r/${room.id}`);
  } catch (err) {
    error.value = err instanceof Error ? err.message : t('errors.generic');
  } finally {
    busy.value = false;
  }
}

const occupied = (r: RoomDTO) => r.seats.filter((s) => s.user).length;

onMounted(() => {
  if (dare) hit('/truco/reto-abierto');
  void load();
});
</script>

<template>
  <div class="home">
    <Briefing
      v-if="briefing"
      :busy="starting"
      :error="error"
      @start="playNow"
      @close="briefing = false"
    />
    <section class="hero-felt truco-hero">
      <div class="relative z-10">
        <template v-if="dare">
          <h1>{{ t('dare.title') }}</h1>
          <p>
            {{
              t(dare.mine > dare.theirs ? 'dare.friendWon' : 'dare.friendLost', {
                mine: dare.mine,
                theirs: dare.theirs,
              })
            }}
          </p>
          <p>{{ howToWin }}</p>
        </template>
        <template v-else>
          <h1>{{ t('trucoPage.title') }}</h1>
          <p>{{ t('trucoPage.lead') }}</p>
        </template>
        <div class="mt-6 flex flex-wrap gap-3 sm:max-w-lg">
          <button class="go" :disabled="starting" @click="playNow()">
            {{ t('trucoPage.play') }}
          </button>
          <a v-if="!dare" class="go-alt" href="#amigos">{{ t('home.friend') }}</a>
        </div>
        <a :href="link('/como-jugar-al-truco/')" class="mt-3 inline-block py-2 text-lg underline">{{
          t('trucoPage.learn')
        }}</a>
        <p v-if="error" role="alert">{{ error }}</p>
      </div>
      <div class="pointer-events-none absolute top-1/2 right-10 hidden -translate-y-1/2 lg:flex">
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

    <div class="mt-12 grid gap-8 lg:grid-cols-2">
      <section id="amigos" class="scroll-mt-20">
        <h2 class="text-2xl font-bold">{{ t('trucoPage.friendsTitle') }}</h2>
        <p class="mt-1 mb-4 text-stone-300">{{ t('trucoPage.friendsText') }}</p>
        <div class="grid gap-3 sm:grid-cols-2">
          <button class="friend-go" :disabled="busy" @click="withFriend('truco')">
            <span aria-hidden="true">🃏</span> {{ t('trucoPage.friendTruco') }}
          </button>
          <button class="friend-go" :disabled="busy" @click="withFriend('chess')">
            <span aria-hidden="true">♟️</span> {{ t('trucoPage.friendChess') }}
          </button>
        </div>
        <p v-if="error" role="alert" class="mt-3 text-rose-300">{{ error }}</p>
        <details class="mt-4">
          <summary class="cursor-pointer py-2 text-stone-300">{{ t('trucoPage.more') }}</summary>
          <form class="mt-2 space-y-4" @submit.prevent="create">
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
            </template>

            <div v-else>
              <label class="label" for="minutes">{{ t('lobby.timeControl') }}</label>
              <select id="minutes" v-model.number="form.minutes" class="input">
                <option v-for="n in [1, 3, 5, 10, 30]" :key="n" :value="n">
                  {{ t('lobby.minutes', { n }) }}
                </option>
              </select>
            </div>
            <div class="space-y-3">
              <template v-if="form.gameId === 'truco'">
                <label class="flex items-center gap-2 text-sm">
                  <input v-model="form.flor" type="checkbox" class="accent-amber-400" />
                  {{ t('lobby.flor') }}
                </label>
                <label class="flex items-start gap-2 text-sm">
                  <input v-model="form.reveal" type="checkbox" class="mt-0.5 accent-amber-400" />
                  <span>👁️ {{ t('reveal.option') }}</span>
                </label>
              </template>
              <label v-if="!inApp" class="flex items-center gap-2 text-sm">
                <input v-model="form.private" type="checkbox" class="accent-amber-400" />
                {{ t('lobby.private') }}
              </label>
            </div>
            <button class="go w-full" :disabled="busy">{{ t('lobby.create') }}</button>
          </form>
        </details>
      </section>

      <section>
        <template v-if="rooms.length > 0 && !inApp">
          <h2 class="mb-4 text-2xl font-bold">{{ t('lobby.publicRooms') }}</h2>
          <ul class="mb-10 grid gap-3">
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
                  <span class="text-amber-300">{{ t('room.status.lobby') }}</span>
                </p>
              </div>
              <RouterLink :to="`/r/${r.id}`" class="btn-ghost !py-1.5">
                {{ t('lobby.enter') }}
              </RouterLink>
            </li>
          </ul>
        </template>
        <h2 class="text-2xl font-bold">{{ t('trucoPage.coach') }}</h2>
        <p class="mt-1 text-stone-300">{{ t('trucoPage.coachText') }}</p>
        <button class="btn-ghost mt-4 mb-10" :disabled="starting" @click="briefing = true">
          {{ t('trucoPage.coachCta') }}
        </button>
        <div class="solo-web">
          <h2 class="text-2xl font-bold">{{ t('trucoPage.ownTitle') }}</h2>
          <p class="mt-1 text-stone-300">{{ t('trucoPage.ownText') }}</p>
          <RouterLink to="/agents" class="btn-ghost mt-4">{{ t('trucoPage.ownCta') }}</RouterLink>
        </div>
      </section>
    </div>

    <section class="mt-12 grid items-start gap-8 lg:grid-cols-2">
      <div>
        <h2 class="text-2xl font-bold">{{ t('trucoPage.howTitle') }}</h2>
        <ol class="mt-3 list-decimal space-y-3 pl-6 text-lg text-stone-200">
          <li v-for="(_, i) in 5" :key="i">{{ t(`trucoPage.how[${i}]`) }}</li>
        </ol>
        <p class="mt-4 flex flex-wrap gap-x-6 text-amber-300">
          <a :href="link('/como-jugar-al-truco/')" class="py-1.5 underline">{{
            t('trucoPage.rules')
          }}</a>
          <a :href="link('/valor-de-las-cartas-del-truco/')" class="py-1.5 underline">{{
            t('trucoPage.cards')
          }}</a>
          <a :href="link('/como-se-cuenta-el-envido/')" class="py-1.5 underline">{{
            t('trucoPage.envido')
          }}</a>
          <a :href="link('/senas-del-truco/')" class="py-1.5 underline">{{
            t('trucoPage.signs')
          }}</a>
        </p>
      </div>
      <a :href="link('/valor-de-las-cartas-del-truco/')">
        <img
          :src="link('/assets/truco/cartas-orden-1.webp')"
          width="1200"
          height="1235"
          loading="lazy"
          class="h-auto w-full max-w-md rounded-2xl"
          :alt="t('trucoPage.cards')"
        />
      </a>
    </section>

    <FaqList from="trucoPage.faq" :title="t('trucoPage.faqTitle')" />
  </div>
</template>

<style scoped>
.friend-go {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 84px;
  padding: 12px 20px;
  border-radius: 14px;
  text-align: left;
  font-size: 20px;
  font-weight: 800;
  color: #1a120a;
  background: #f2c14b;
}
.friend-go:hover {
  background: #ffd467;
}
.friend-go span {
  font-size: 34px;
}
</style>
