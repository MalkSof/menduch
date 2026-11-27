<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  createDefaultRegistry,
  type AnyGameEngine,
  type chess,
  type truco,
} from '@menduch/engines';
import ChessBoard from '../components/ChessBoard.vue';
import TrucoCard from '../components/TrucoCard.vue';
import TrucoTable from '../components/TrucoTable.vue';
import { api } from '../lib/api';
import type { MatchSnapshot, SeatDTO } from '../lib/types';

interface ReplayLog {
  matchId: string;
  gameId: string;
  config: unknown;
  seatCount: number;
  seed: string;
  lineup: { index: number; userId: string | null }[];
  events: { seq: number; seat: number; move: string; at: number }[];
}

const props = defineProps<{ id: string }>();
const { t } = useI18n();
const registry = createDefaultRegistry();

const log = ref<ReplayLog | null>(null);
const states = shallowRef<unknown[]>([]);
const step = ref(0);
const error = ref('');
const engine = computed<AnyGameEngine | null>(() =>
  log.value ? registry.get(log.value.gameId) : null,
);

onMounted(async () => {
  try {
    const l = await api<ReplayLog>(`/api/matches/${props.id}/replay`);
    const e = registry.get(l.gameId);
    // Rebuild every intermediate state locally with the same pure engine.
    let s: unknown = e.setup(l.config, l.seatCount, l.seed);
    const all = [s];
    for (const ev of l.events) {
      s = e.apply(s, ev.seat, e.decodeMove(ev.move), { now: ev.at });
      all.push(s);
    }
    log.value = l;
    states.value = all;
    step.value = all.length - 1;
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err);
  }
});

const seats = computed<SeatDTO[]>(() =>
  (log.value?.lineup ?? []).map((l) => ({
    index: l.index,
    user: { id: l.userId ?? '', name: `#${l.index + 1}` },
    agent: null,
    mode: 'human',
    personality: 'clasico',
    playbook: null,
  })),
);

const snapshot = computed<MatchSnapshot | null>(() => {
  const e = engine.value;
  const state = states.value[step.value];
  if (!e || !log.value || state === undefined) return null;
  return {
    matchId: log.value.matchId,
    roomId: '',
    gameId: log.value.gameId,
    status: e.isOver(state).over ? 'finished' : 'playing',
    seq: step.value,
    seat: null,
    view: e.view(state, null),
    awaiting: e.currentSeats(state),
    legalMoves: [],
    segment: e.segment?.(state) ?? 1,
    outcome: null,
    lastMove: lastEvent.value ? { seat: lastEvent.value.seat, move: lastEvent.value.move } : null,
  };
});

/** Truco replays may show every hand: the match is over. */
const revealed = computed(() => {
  if (log.value?.gameId !== 'truco') return [];
  const s = states.value[step.value] as truco.TrucoState | undefined;
  return s ? s.hand.inHand : [];
});
const lastEvent = computed(() => (step.value > 0 ? log.value?.events[step.value - 1] : undefined));
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-4 px-4 py-6">
    <h1 class="font-display text-2xl font-bold">{{ t('replay.title') }}</h1>
    <p v-if="error" class="text-rose-300">{{ error }}</p>
    <template v-if="log && snapshot">
      <div class="panel flex flex-wrap items-center gap-3 p-3">
        <button class="btn-ghost !px-3" :disabled="step === 0" @click="step = 0">⏮</button>
        <button class="btn-ghost !px-3" :disabled="step === 0" @click="step--">◀</button>
        <input
          v-model.number="step"
          type="range"
          min="0"
          :max="states.length - 1"
          class="flex-1 accent-amber-400"
        />
        <button class="btn-ghost !px-3" :disabled="step === states.length - 1" @click="step++">
          ▶
        </button>
        <button
          class="btn-ghost !px-3"
          :disabled="step === states.length - 1"
          @click="step = states.length - 1"
        >
          ⏭
        </button>
        <span class="w-full text-sm text-stone-400 sm:w-auto">
          {{
            step === 0 ? t('replay.start') : t('replay.move', { n: step, total: states.length - 1 })
          }}
          <template v-if="lastEvent">
            · #{{ lastEvent.seat + 1 }}:
            <code class="text-amber-200">{{ lastEvent.move }}</code></template
          >
        </span>
      </div>
      <template v-if="log.gameId === 'truco'">
        <TrucoTable
          :snapshot="snapshot as MatchSnapshot<truco.TrucoView>"
          :seats="seats"
          :can-act="false"
        />
        <div class="panel flex flex-wrap gap-6 p-4">
          <div v-for="(cards, seat) in revealed" :key="seat" class="flex items-center gap-2">
            <span class="text-sm text-stone-400">#{{ seat + 1 }}</span>
            <TrucoCard v-for="c in cards" :key="c" :card="c" size="sm" />
          </div>
        </div>
      </template>
      <ChessBoard
        v-else
        :snapshot="snapshot as MatchSnapshot<chess.ChessView>"
        :seats="seats"
        :can-act="false"
      />
    </template>
  </div>
</template>
