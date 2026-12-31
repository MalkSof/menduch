<script setup lang="ts">
import { computed, onMounted, ref, toRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import type { chess, truco } from '@menduch/engines';
import ChessBoard from '../components/ChessBoard.vue';
import DareResult from '../components/DareResult.vue';
import DtOrders from '../components/DtOrders.vue';
import AdsLine from '../components/AdsLine.vue';
import RoomSidebar from '../components/RoomSidebar.vue';
import TrucoTable from '../components/TrucoTable.vue';
import { api } from '../lib/api';
import { base } from '../lib/locale';
import type { AgentDTO, MatchSnapshot, RoomDTO } from '../lib/types';
import { useRoom } from '../lib/use-room';
import { useSession } from '../stores/session';

const props = defineProps<{ id: string }>();
const PERSONALITY_IDS = ['clasico', 'chamuyero', 'conservador', 'picante'] as const;
const route = useRoute();
const { t } = useI18n();
const session = useSession();

const code = computed(() => (typeof route.query.code === 'string' ? route.query.code : undefined));
const channel = useRoom(toRef(props, 'id'), code);
const { room, match, mySeat, mySeatInfo, isOwner, error, actions, notices } = channel;

function agentPresence(seatIndex: number): { label: string; dot: string } | null {
  const s = room.value?.seats[seatIndex];
  if (s?.mode !== 'agent' || !s.agent) return null;
  if (!s.agent.lastSeenAt) return { label: t('presence.never'), dot: 'bg-stone-500' };
  const online = Date.now() - new Date(s.agent.lastSeenAt).getTime() < 90_000;
  const thinking = online && match.value?.awaiting.includes(seatIndex);
  return thinking
    ? { label: t('presence.thinking'), dot: 'bg-amber-400 animate-pulse' }
    : online
      ? { label: t('presence.online'), dot: 'bg-emerald-400' }
      : { label: t('presence.offline'), dot: 'bg-rose-500' };
}
function noticeText(n: { kind: string; seat: number; move?: string; secondsLeft?: number }) {
  const who = seatLabel(n.seat);
  return n.kind === 'turn_warning'
    ? t('notice.turnWarning', { who, n: n.secondsLeft ?? 0 })
    : t('notice.fallbackPlayed', { who, move: n.move ?? '' });
}

const agents = ref<AgentDTO[]>([]);
const agentChoice = ref('');
onMounted(async () => {
  if (session.loggedIn) {
    agents.value = (await api<AgentDTO[]>('/api/me/agents')).filter((a) => a.status === 'active');
    agentChoice.value = agents.value[0]?.id ?? '';
  }
});

const full = computed(() => room.value?.seats.every((s) => s.user) ?? false);
/** Guests come to play with a friend, so all they see is how to bring them. */
const guest = computed(() => Boolean(session.user?.isAnonymous));
const simple = computed(() => guest.value && Boolean(room.value?.inviteCode) && isOwner.value);
let started = false;
watch(
  () => simple.value && full.value && room.value?.status === 'lobby',
  (ready) => {
    if (!ready || started) return;
    started = true;
    void actions.start();
  },
);
const canAct = computed(
  () => mySeatInfo.value?.mode === 'human' && room.value?.status === 'playing',
);
const inviteUrl = computed(() =>
  room.value?.inviteCode ? `${window.location.origin}${base}i/${room.value.inviteCode}` : '',
);
const whatsappInvite = computed(() => {
  const game = t(`games.${room.value?.gameId ?? 'truco'}`).toLowerCase();
  const text = 'desafio' in route.query ? t('dare.chess') : t('room.whatsappText', { game });
  return `https://wa.me/?text=${encodeURIComponent(`${text} ${inviteUrl.value}`)}`;
});
const copied = ref(false);
async function copyInvite() {
  await navigator.clipboard.writeText(inviteUrl.value);
  copied.value = true;
  setTimeout(() => (copied.value = false), 1500);
}

function seatLabel(i: number) {
  const s = room.value?.seats[i];
  if (!s?.user) return t('room.empty');
  if (s.mode === 'fallback_bot') return '🤖 Bot';
  if (s.mode === 'house_ai') return `🤖 ${t('dt.aiOf', { name: s.user.name })}`;
  if (s.mode === 'agent' && s.agent) return `🤖 ${s.agent.name} (${s.user.name})`;
  return s.user.name;
}

const truSnap = computed(() => match.value as MatchSnapshot<truco.TrucoView> | null);
const chessSnap = computed(() => match.value as MatchSnapshot<chess.ChessView> | null);

const resultText = computed(() => {
  const o = match.value?.outcome;
  if (!o?.over || !room.value) return null;
  const winners = o.winners ?? [];
  if (winners.length === 0) {
    const reason =
      room.value.gameId === 'chess'
        ? (o.score as { reason?: string } | undefined)?.reason
        : undefined;
    return `${t('room.draw')}${reason ? ` ${t(`chess.reasons.${reason}`)}` : ''}`;
  }
  if (mySeat.value !== null) {
    return winners.includes(mySeat.value) ? t('room.youWin') : t('room.youLose');
  }
  return t('room.winner', { who: winners.map((w) => seatLabel(w)).join(' & ') });
});

/** My points and the machine's, at the end of a truco match. */
const trucoScore = computed(() => {
  const o = match.value?.outcome;
  if (!o?.over || room.value?.gameId !== 'truco' || mySeat.value === null) return null;
  const score = o.score as [number, number] | undefined;
  const [mine, theirs] = mySeat.value % 2 ? [score?.[1], score?.[0]] : [score?.[0], score?.[1]];
  return mine === undefined || theirs === undefined ? null : { mine, theirs };
});
/** Chess has no machine to do better than: the dare is a new game against me. */
const router = useRouter();
const opening = ref(false);
async function dareAtChess() {
  opening.value = true;
  try {
    const next = await api<RoomDTO>('/api/rooms', {
      body: { gameId: 'chess', seats: 2, visibility: 'private', config: room.value?.config },
    });
    await api(`/api/rooms/${next.id}/join`, { body: { seat: 0 } });
    await router.push({ path: `/r/${next.id}`, query: { desafio: '1' } });
  } catch (err) {
    error.value = err instanceof Error ? err.message : t('errors.generic');
  } finally {
    opening.value = false;
  }
}

const play = (move: string) => actions.play(move);
</script>

<template>
  <div class="mx-auto max-w-7xl px-4 py-3 sm:py-6">
    <div v-if="!room" class="py-20 text-center text-stone-400">
      <p v-if="error" class="text-rose-300">{{ error }}</p>
      <p v-else>…</p>
    </div>
    <template v-else>
      <header class="mb-2 flex items-center gap-2 sm:mb-4 sm:flex-wrap sm:gap-3">
        <RouterLink
          to="/truco"
          class="shrink-0 text-sm text-stone-400 hover:text-amber-300"
          :aria-label="t('room.backToLobby')"
          >← <span class="hidden sm:inline">{{ t('room.backToLobby') }}</span></RouterLink
        >
        <h1 class="font-display min-w-0 truncate text-base font-bold sm:text-2xl">
          {{ room.name }}
        </h1>
        <span
          class="hidden rounded-full bg-white/5 px-3 py-1 text-xs ring-1 ring-white/10 sm:inline"
        >
          {{ room.gameId === 'truco' ? '🃏' : '♟️' }} {{ t(`games.${room.gameId}`) }} ·
          {{ t(`room.status.${room.status}`) }}
        </span>
        <span v-if="mySeat === null && room.status !== 'lobby'" class="text-xs text-stone-400"
          >👀 {{ t('room.spectating') }}</span
        >
      </header>

      <p v-if="error" class="mb-3 rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
        {{ error }}
      </p>

      <div class="grid gap-6 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section>
          <!-- Lobby -->
          <div v-if="room.status === 'lobby'" class="space-y-4">
            <div v-if="simple && !full" class="panel space-y-4 p-5 text-center sm:p-8">
              <h2 class="font-display text-3xl font-bold">{{ t('room.friendTitle') }}</h2>
              <div class="mx-auto grid max-w-lg gap-3">
                <a class="go" :href="whatsappInvite" target="_blank" rel="noopener">{{
                  t('room.whatsapp')
                }}</a>
                <button class="go-alt" @click="copyInvite">
                  {{ copied ? t('room.copiedLink') : t('room.copyLink') }}
                </button>
              </div>
              <p class="text-lg text-stone-300">{{ t('room.friendWait') }}</p>
              <p class="text-sm break-all text-stone-400 select-all">{{ inviteUrl }}</p>
            </div>
            <div v-if="!simple" class="grid gap-3 sm:grid-cols-2">
              <div v-for="s in room.seats" :key="s.index" class="panel flex items-center gap-3 p-4">
                <div
                  class="flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold"
                  :class="
                    s.index % 2 === 0
                      ? 'bg-amber-400/20 text-amber-200'
                      : 'bg-sky-400/20 text-sky-200'
                  "
                >
                  {{ s.index + 1 }}
                </div>
                <div class="min-w-0 flex-1">
                  <p class="truncate font-semibold" :class="s.user ? '' : 'text-stone-500'">
                    {{ seatLabel(s.index) }}
                  </p>
                  <p
                    v-if="agentPresence(s.index)"
                    class="flex items-center gap-1.5 text-xs text-stone-300"
                  >
                    <span class="h-2 w-2 rounded-full" :class="agentPresence(s.index)?.dot" />
                    {{ agentPresence(s.index)?.label }}
                  </p>
                  <label
                    v-if="
                      s.user &&
                      s.mode !== 'human' &&
                      s.user.id === session.user?.id &&
                      room.gameId === 'truco'
                    "
                    class="mt-1 flex items-center gap-1.5 text-xs text-stone-400"
                    :title="t(`personality.hints.${s.personality}`)"
                  >
                    {{ t('personality.label') }}
                    <select
                      class="rounded-md bg-stone-950/70 px-1.5 py-0.5 text-xs text-stone-100 ring-1 ring-white/10"
                      :value="s.personality"
                      @change="
                        actions.setPersonality(s.index, ($event.target as HTMLSelectElement).value)
                      "
                    >
                      <option v-for="p in PERSONALITY_IDS" :key="p" :value="p">
                        {{ t(`personality.icons.${p}`) }} {{ t(`personality.names.${p}`) }}
                      </option>
                    </select>
                  </label>
                  <p
                    v-else-if="s.user && s.mode !== 'human' && room.gameId === 'truco'"
                    class="mt-1 text-xs text-stone-400"
                    :title="t(`personality.hints.${s.personality}`)"
                  >
                    {{ t(`personality.icons.${s.personality}`) }}
                    {{ t(`personality.names.${s.personality}`) }}
                  </p>
                  <p class="text-xs text-stone-400">
                    <template v-if="room.seatCount === 4"
                      >{{ t('room.team', { n: (s.index % 2) + 1 }) }} ·
                    </template>
                    <template v-if="s.user">{{ t(`room.modes.${s.mode}`) }}</template>
                  </p>
                </div>
                <div v-if="session.loggedIn" class="flex flex-col gap-1">
                  <template v-if="!s.user">
                    <button class="btn-primary !px-3 !py-1 text-xs" @click="actions.sit(s.index)">
                      {{ t('room.sitHere') }}
                    </button>
                    <button
                      v-if="agentChoice"
                      class="btn-ghost !px-3 !py-1 text-xs"
                      @click="actions.sit(s.index, 'agent', agentChoice)"
                    >
                      {{ t('room.sitAgent') }}
                    </button>
                    <button
                      v-if="isOwner"
                      class="btn-ghost !px-3 !py-1 text-xs"
                      @click="actions.addBot(s.index)"
                    >
                      {{ t('room.addBot') }}
                    </button>
                  </template>
                  <button
                    v-else-if="s.user.id === session.user?.id"
                    class="btn-ghost !px-3 !py-1 text-xs"
                    @click="actions.leave(s.index)"
                  >
                    {{ t('room.leave') }}
                  </button>
                </div>
              </div>
            </div>
            <div v-if="agents.length > 1" class="flex items-center gap-2 text-sm text-stone-400">
              <span>🤖</span>
              <select v-model="agentChoice" class="input !w-auto">
                <option v-for="a in agents" :key="a.id" :value="a.id">{{ a.name }}</option>
              </select>
            </div>
            <div
              v-if="room.inviteCode && !simple"
              class="panel flex flex-wrap items-center gap-3 p-4"
            >
              <span class="label !mb-0">{{ t('room.invite') }}</span>
              <code class="flex-1 truncate text-sm text-stone-300">{{ inviteUrl }}</code>
              <button class="btn-ghost !py-1.5 text-xs" @click="copyInvite">
                {{ copied ? t('room.copied') : t('room.copy') }}
              </button>
              <a
                class="btn-primary !py-1.5 text-xs"
                :href="whatsappInvite"
                target="_blank"
                rel="noopener"
                >{{ t('room.whatsapp') }}</a
              >
            </div>
            <div v-if="isOwner && !simple" class="flex items-center gap-3">
              <button class="btn-primary" :disabled="!full" @click="actions.start()">
                ▶ {{ t('room.start') }}
              </button>
              <span v-if="!full" class="text-sm text-stone-400">{{ t('room.startHint') }}</span>
            </div>
          </div>

          <!-- Table -->
          <template v-else-if="match">
            <div
              v-if="resultText"
              class="font-display mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-400 px-5 py-3 text-xl font-bold text-stone-950"
            >
              🏆 {{ resultText }}
              <RouterLink
                :to="`/m/${match.matchId}/replay`"
                class="btn bg-stone-950 text-amber-200 hover:bg-stone-800"
              >
                {{ t('room.replay') }}
              </RouterLink>
              <RouterLink
                v-if="mySeatInfo?.playbook"
                to="/agents"
                class="w-full text-sm font-semibold text-stone-900 underline underline-offset-4"
              >
                {{ t('dt.ownCta') }} →
              </RouterLink>
            </div>
            <DareResult v-if="trucoScore" :room-id="room.id" :score="trucoScore" />
            <div
              v-if="resultText && room.gameId === 'chess' && mySeat !== null"
              class="mb-4 text-center"
            >
              <button class="go" :disabled="opening" @click="dareAtChess">
                {{ t('dare.send') }}
              </button>
            </div>
            <TrucoTable
              v-if="room.gameId === 'truco' && truSnap"
              :snapshot="truSnap"
              :seats="room.seats"
              :can-act="canAct"
              @move="play"
            >
              <template #status>
                <p
                  v-if="mySeatInfo?.mode === 'agent' && !match.outcome"
                  class="rounded-lg bg-black/40 px-3 py-1.5 text-sm text-sky-200"
                >
                  🤖 {{ t('truco.agentHasControl') }}
                </p>
                <DtOrders v-else-if="mySeatInfo?.playbook && !match.outcome" :channel="channel" />
              </template>
            </TrucoTable>
            <ChessBoard
              v-else-if="room.gameId === 'chess' && chessSnap"
              :snapshot="chessSnap"
              :seats="room.seats"
              :can-act="canAct"
              @move="play"
            />
            <AdsLine v-if="resultText" placement="result" />
          </template>
        </section>

        <RoomSidebar v-if="!simple || room.status !== 'lobby'" :channel="channel" />
      </div>
    </template>
    <TransitionGroup
      name="toast"
      tag="div"
      class="fixed right-4 bottom-4 z-50 flex max-w-sm flex-col gap-2"
    >
      <div
        v-for="n in notices"
        :key="n.id"
        class="rounded-xl px-4 py-3 text-sm shadow-2xl ring-1"
        :class="
          n.kind === 'turn_warning'
            ? 'bg-amber-400 text-stone-950 ring-amber-300'
            : 'bg-stone-900 text-stone-100 ring-white/10'
        "
      >
        {{ n.kind === 'turn_warning' ? '⏳' : '🤖' }} {{ noticeText(n) }}
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toast-enter-active,
.toast-leave-active {
  transition: all 0.3s ease;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(30px);
}
</style>
