<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { chess } from '@menduch/engines';
import type { MatchSnapshot, SeatDTO } from '../lib/types';

const props = defineProps<{
  snapshot: MatchSnapshot<chess.ChessView>;
  seats: SeatDTO[];
  canAct: boolean;
}>();
const emit = defineEmits<{ move: [move: string] }>();
const { t } = useI18n();

const view = computed(() => props.snapshot.view);
const flipped = computed(() => view.value.seat === 1);

const GLYPH: Record<string, string> = {
  K: '♔',
  Q: '♕',
  R: '♖',
  B: '♗',
  N: '♘',
  P: '♙',
  k: '♚',
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
};

/** 8x8 board from FEN, rank 8 first. */
const board = computed(() => {
  const rows = (view.value.fen.split(' ')[0] ?? '').split('/');
  return rows.map((row) => {
    const out: (string | null)[] = [];
    for (const ch of row) {
      if (/\d/.test(ch)) out.push(...Array<null>(Number(ch)).fill(null));
      else out.push(ch);
    }
    return out;
  });
});

const files = 'abcdefgh';
const squareName = (r: number, f: number) => `${files[f]}${8 - r}`;
const order = computed(() => (flipped.value ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]));

const legal = computed(() =>
  props.canAct
    ? props.snapshot.legalMoves.filter((m) => m.startsWith('move:')).map((m) => m.slice(5))
    : [],
);
const selected = ref<string | null>(null);
const targets = computed(() =>
  selected.value
    ? new Set(
        legal.value.filter((m) => m.startsWith(selected.value ?? '')).map((m) => m.slice(2, 4)),
      )
    : new Set<string>(),
);
const lastMove = computed(() => view.value.lastMove);

function click(sq: string) {
  if (selected.value && targets.value.has(sq)) {
    const candidates = legal.value.filter((m) => m.startsWith(`${selected.value}${sq}`));
    const uci = candidates.find((m) => m.endsWith('q')) ?? candidates[0];
    selected.value = null;
    if (uci) emit('move', `move:${uci}`);
    return;
  }
  selected.value = legal.value.some((m) => m.startsWith(sq)) ? sq : null;
}

// Live clocks.
const now = ref(Date.now());
let timer: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  timer = setInterval(() => (now.value = Date.now()), 200);
});
onBeforeUnmount(() => clearInterval(timer));

function clock(seat: 0 | 1): string | null {
  const c = view.value.clocks;
  if (!c) return null;
  let ms = c[seat];
  if (view.value.clockRunning && view.value.toMove === seat && view.value.lastMoveAt) {
    ms -= now.value - view.value.lastMoveAt;
  }
  ms = Math.max(0, ms);
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function seatName(i: number) {
  const s = props.seats[i];
  if (!s?.user) return '—';
  if (s.mode === 'fallback_bot') return 'Bot';
  if (s.mode === 'agent' && s.agent) return s.agent.name;
  return s.user.name;
}

const topSeat = computed<0 | 1>(() => (flipped.value ? 0 : 1));
const bottomSeat = computed<0 | 1>(() => (flipped.value ? 1 : 0));
const playerLabel = (seat: 0 | 1) =>
  `${seat === 0 ? '♔' : '♚'} ${seatName(seat)} · ${seat === 0 ? t('chess.white') : t('chess.black')}`;

const actions = computed(() =>
  props.canAct
    ? props.snapshot.legalMoves.filter((m) => !m.startsWith('move:') && m !== 'claim_timeout')
    : [],
);
const actionLabel = (m: string) =>
  ({
    offer_draw: t('chess.offerDraw'),
    accept_draw: t('chess.acceptDraw'),
    decline_draw: t('chess.declineDraw'),
    resign: t('chess.resign'),
  })[m] ?? m;

const pairs = computed(() => {
  const out: [string, string | undefined][] = [];
  for (let i = 0; i < view.value.san.length; i += 2)
    out.push([view.value.san[i] ?? '', view.value.san[i + 1]]);
  return out;
});
</script>

<template>
  <div class="grid gap-4 lg:grid-cols-[auto_14rem]">
    <div class="flex flex-col gap-2">
      <div
        class="flex items-center justify-between rounded-lg bg-stone-900 px-3 py-2 text-sm ring-1 ring-white/10"
      >
        <span :class="snapshot.awaiting.includes(topSeat) ? 'text-amber-300' : ''">{{
          playerLabel(topSeat)
        }}</span>
        <span
          v-if="clock(topSeat)"
          class="font-mono text-lg"
          :class="snapshot.awaiting.includes(topSeat) ? 'text-amber-300' : 'text-stone-400'"
          >{{ clock(topSeat) }}</span
        >
      </div>
      <div
        class="grid aspect-square w-full max-w-[36rem] grid-cols-8 overflow-hidden rounded-lg shadow-2xl ring-4 ring-amber-900/60"
      >
        <template v-for="r in order" :key="r">
          <button
            v-for="f in order"
            :key="`${r}-${f}`"
            type="button"
            class="relative flex aspect-square items-center justify-center text-[clamp(1.5rem,5vw,3rem)] leading-none"
            :class="[
              (r + f) % 2 === 0 ? 'bg-amber-100' : 'bg-amber-700',
              selected === squareName(r, f) ? '!bg-emerald-400' : '',
              lastMove &&
              (lastMove.slice(0, 2) === squareName(r, f) ||
                lastMove.slice(2, 4) === squareName(r, f))
                ? 'after:absolute after:inset-0 after:bg-yellow-300/40'
                : '',
            ]"
            @click="click(squareName(r, f))"
          >
            <span
              class="relative z-10"
              :class="
                board[r]?.[f] && board[r]![f] === board[r]![f]!.toUpperCase()
                  ? 'text-white [text-shadow:0_0_2px_#000,0_0_2px_#000]'
                  : 'text-stone-950'
              "
            >
              {{ board[r]?.[f] ? GLYPH[board[r]![f]!] : '' }}
            </span>
            <span
              v-if="targets.has(squareName(r, f))"
              class="absolute z-20 h-1/4 w-1/4 rounded-full bg-emerald-600/70"
            />
          </button>
        </template>
      </div>
      <div
        class="flex items-center justify-between rounded-lg bg-stone-900 px-3 py-2 text-sm ring-1 ring-white/10"
      >
        <span :class="snapshot.awaiting.includes(bottomSeat) ? 'text-amber-300' : ''">{{
          playerLabel(bottomSeat)
        }}</span>
        <span
          v-if="clock(bottomSeat)"
          class="font-mono text-lg"
          :class="snapshot.awaiting.includes(bottomSeat) ? 'text-amber-300' : 'text-stone-400'"
          >{{ clock(bottomSeat) }}</span
        >
      </div>
      <p v-if="view.inCheck && !snapshot.outcome" class="text-center font-semibold text-rose-300">
        {{ t('chess.check') }}
      </p>
    </div>
    <aside class="panel flex flex-col gap-3 p-3 text-sm">
      <p
        v-if="view.drawOffer !== null && view.drawOffer !== view.seat"
        class="rounded bg-amber-400/20 px-2 py-1 text-amber-200"
      >
        {{ t('chess.drawOffered', { who: seatName(view.drawOffer) }) }}
      </p>
      <ol class="max-h-80 flex-1 overflow-y-auto font-mono text-xs">
        <li v-for="(p, i) in pairs" :key="i" class="grid grid-cols-[2rem_1fr_1fr] gap-1 py-0.5">
          <span class="text-stone-500">{{ i + 1 }}.</span><span>{{ p[0] }}</span
          ><span>{{ p[1] ?? '' }}</span>
        </li>
      </ol>
      <div v-if="actions.length" class="flex flex-wrap gap-2">
        <button
          v-for="m in actions"
          :key="m"
          class="btn-ghost !px-3 !py-1.5 text-xs"
          :class="m === 'resign' ? '!text-rose-300' : ''"
          @click="emit('move', m)"
        >
          {{ actionLabel(m) }}
        </button>
      </div>
    </aside>
  </div>
</template>
