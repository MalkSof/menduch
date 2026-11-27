<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { truco } from '@menduch/engines';
import type { MatchSnapshot, SeatDTO } from '../lib/types';
import PorotoTally from './cards/PorotoTally.vue';
import PlayerBadge from './PlayerBadge.vue';
import RevealPanel from './RevealPanel.vue';
import TrucoCard from './TrucoCard.vue';

const props = defineProps<{
  snapshot: MatchSnapshot<truco.TrucoView>;
  seats: SeatDTO[];
  /** True when I may click (my seat is in manual mode). */
  canAct: boolean;
}>();
const emit = defineEmits<{ move: [move: string] }>();
const { t, te } = useI18n();

type Pos = 'bottom' | 'top' | 'left' | 'right';

const view = computed(() => props.snapshot.view);
const me = computed(() => view.value.seat);
const pivot = computed(() => me.value ?? 0);
const n = computed(() => view.value.seats);

/** Seat at each table position, relative to me (bottom). */
const at = computed<Record<Pos, number | null>>(() => {
  const p = pivot.value;
  if (n.value === 2) return { bottom: p, top: (p + 1) % 2, left: null, right: null };
  return { bottom: p, right: (p + 1) % 4, top: (p + 2) % 4, left: (p + 3) % 4 };
});
const bottomSeat = computed(() => at.value.bottom ?? 0);
const others = computed(() =>
  (['top', 'left', 'right'] as const).flatMap((pos) => {
    const seat = at.value[pos];
    return seat === null ? [] : [{ pos, seat }];
  }),
);

function seatName(i: number): string {
  const s = props.seats[i];
  if (!s?.user) return `#${i + 1}`;
  if (s.mode === 'fallback_bot') return 'Bot';
  if (s.mode === 'house_ai') {
    return i === props.snapshot.seat ? t('dt.yourAi') : t('dt.aiOf', { name: s.user.name });
  }
  if (s.mode === 'agent' && s.agent) return s.agent.name;
  return s.user.name;
}
function seatKind(i: number): 'human' | 'agent' | 'bot' {
  const mode = props.seats[i]?.mode;
  if (mode === 'fallback_bot' || mode === 'house_ai') return 'bot';
  return mode === 'agent' ? 'agent' : 'human';
}

const myTeam = computed(() => view.value.myTeam ?? 0);
const teamLabel = (team: number) =>
  view.value.myTeam === null
    ? t('room.team', { n: team + 1 })
    : team === myTeam.value
      ? t('truco.us')
      : t('truco.them');

/** Deterministic small tilt per card so the table looks hand-played. */
function tiltOf(card: string): number {
  let h = 0;
  for (const ch of card) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return ((Math.abs(h) % 13) - 6) * 1.2;
}

function playedBy(seat: number) {
  return view.value.tricks.flatMap((trick, i) =>
    trick.plays
      .filter((p) => p.seat === seat)
      .map((p) => ({
        card: p.card,
        trick: i,
        highlight:
          trick.winner === 'parda'
            ? ('parda' as const)
            : trick.winningSeat === seat && trick.winner !== null
              ? ('win' as const)
              : null,
      })),
  );
}

const awaiting = computed(() => new Set(props.snapshot.awaiting));
const myMoves = computed(() => (props.canAct ? props.snapshot.legalMoves : []));
const playable = (card: string) => myMoves.value.includes(`play_card:${card}`);
const otherMoves = computed(() => myMoves.value.filter((m) => !m.startsWith('play_card:')));
const myTurn = computed(() => me.value !== null && awaiting.value.has(me.value));

const moveLabel = (m: string) => (te(`truco.moves.${m}`) ? t(`truco.moves.${m}`) : m);
const callLabel = (c: string) => moveLabel(`call:${c}`);

const pending = computed(() => {
  const p = view.value.pending;
  return p ? { who: seatName(p.bySeat), call: callLabel(p.call) } : null;
});

const envidoText = computed(() => {
  const r = view.value.envido.resolution;
  if (!r) return null;
  const decl = r.declared.map((d) => `${seatName(d.seat)}: ${d.points ?? t('truco.sonBuenas')}`);
  return { head: t('truco.envido', { pts: `+${r.points} ${teamLabel(r.winnerTeam)}` }), decl };
});

const lastHand = computed(() =>
  view.value.lastHand &&
  view.value.lastHand.number === view.value.handNumber - 1 &&
  !props.snapshot.outcome
    ? view.value.lastHand
    : null,
);

/** What a seat just said (calls, answers, folding): its own line, or the move itself. */
function bubble(seat: number): string | null {
  const last = props.snapshot.lastMove;
  if (!last || last.seat !== seat || last.move.startsWith('play_card:')) return null;
  return last.line ?? moveLabel(last.move);
}

/** Who bluffed / backed down the most so far (from finished hands). */
function leader(counts: number[] | undefined): { seat: number; n: number } | null {
  if (!counts) return null;
  let best: { seat: number; n: number } | null = null;
  counts.forEach((count, seat) => {
    if (count > 0 && (!best || count > best.n)) best = { seat, n: count };
  });
  return best;
}
const liar = computed(() => leader(view.value.stats?.bluffs));
const chicken = computed(() => leader(view.value.stats?.scared));

function personalityIcon(seat: number): string {
  const p = props.seats[seat]?.personality ?? 'clasico';
  return te(`personality.icons.${p}`) ? t(`personality.icons.${p}`) : '';
}

const fanTilt = (i: number, total: number) => (i - (total - 1) / 2) * 7;
const fanLift = (i: number, total: number) => Math.abs(i - (total - 1) / 2) * 10;

function actionClass(m: string) {
  if (m === 'fold') return 'act-fold';
  if (m.startsWith('answer:no')) return 'act-no';
  if (m.startsWith('answer:')) return 'act-yes';
  if (m.includes('envido') || m.includes('flor')) return 'act-envido';
  return 'act-truco';
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <!-- Scoreboard -->
    <div
      class="scoreboard grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-2xl px-3 py-2 md:gap-4 md:px-5 md:py-3"
    >
      <div class="flex items-center gap-3">
        <span class="font-display text-3xl font-black text-amber-300 tabular-nums">{{
          view.score[0]
        }}</span>
        <div>
          <p class="text-xs font-semibold tracking-widest text-stone-300 uppercase">
            {{ teamLabel(0) }}
          </p>
          <PorotoTally :score="view.score[0]" :target="view.config.targetScore" color="#fcd34d" />
        </div>
      </div>
      <div class="text-center">
        <p class="font-display text-lg font-bold text-white">
          {{ t('truco.hand', { n: view.handNumber }) }}
        </p>
        <p class="text-xs text-stone-400">
          {{ t('truco.handValue', { n: view.truco.currentValue }) }} ·
          {{ view.config.targetScore }} pts
          <template v-if="view.config.flor"> · flor</template>
        </p>
        <p v-if="liar || chicken" class="mt-0.5 text-[0.7rem] text-amber-200/90">
          <template v-if="liar"
            >🤥 {{ t('reveal.liar') }}: {{ seatName(liar.seat) }} ({{ liar.n }})</template
          >
          <template v-if="liar && chicken"> · </template>
          <template v-if="chicken"
            >😱 {{ t('reveal.chicken') }}: {{ seatName(chicken.seat) }}</template
          >
        </p>
      </div>
      <div class="flex items-center justify-end gap-3 text-right">
        <div>
          <p class="text-xs font-semibold tracking-widest text-stone-300 uppercase">
            {{ teamLabel(1) }}
          </p>
          <PorotoTally :score="view.score[1]" :target="view.config.targetScore" color="#7dd3fc" />
        </div>
        <span class="font-display text-3xl font-black text-sky-300 tabular-nums">{{
          view.score[1]
        }}</span>
      </div>
    </div>

    <!-- Table -->
    <div class="wood rounded-[1.75rem] p-2 md:rounded-[2.75rem] md:p-3.5">
      <div
        class="felt relative h-[26rem] md:h-[calc(100dvh-15.5rem)] md:max-h-[46rem] md:min-h-[24rem] overflow-clip rounded-[1.35rem] md:rounded-[2.25rem]"
      >
        <div class="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span
            class="font-display text-3xl font-black tracking-[0.3em] text-black/10 select-none md:text-7xl"
            >MENDUCH</span
          >
        </div>

        <!-- Other players -->
        <div
          v-for="o in others"
          :key="o.pos"
          class="absolute z-10 flex flex-col items-center"
          :class="{
            'top-3 left-1/2 -translate-x-1/2 gap-16 md:top-4 md:gap-3': o.pos === 'top',
            'top-1/2 left-5 -translate-y-1/2 gap-3': o.pos === 'left',
            'top-1/2 right-5 -translate-y-1/2 gap-3': o.pos === 'right',
          }"
        >
          <div class="flex items-center gap-3 md:flex-col">
            <PlayerBadge
              :name="seatName(o.seat)"
              :icon="personalityIcon(o.seat)"
              :kind="seatKind(o.seat)"
              :team="o.seat % 2"
              :active="awaiting.has(o.seat) && !snapshot.outcome"
              :mano="view.mano === o.seat"
              :bubble="bubble(o.seat)"
              :bubble-key="snapshot.seq"
              bubble-below
            />
            <div class="flex">
              <div
                v-for="k in view.cardCounts[o.seat] ?? 0"
                :key="k"
                class="-ml-4 first:ml-0"
                :style="{
                  transform: `rotate(${fanTilt(k - 1, view.cardCounts[o.seat] ?? 0)}deg)`,
                }"
              >
                <TrucoCard face-down size="xs" />
              </div>
            </div>
          </div>
          <TransitionGroup name="throw-down" tag="div" class="flex gap-3">
            <TrucoCard
              v-for="p in playedBy(o.seat)"
              :key="p.card"
              :card="p.card"
              size="md"
              :highlight="p.highlight"
              :tilt="tiltOf(p.card)"
            />
          </TransitionGroup>
        </div>

        <!-- Center: the active call -->
        <div class="absolute top-1/2 left-1/2 z-20 -translate-x-1/2 -translate-y-1/2">
          <Transition name="shout" mode="out-in">
            <div v-if="pending" :key="`${pending.who}-${pending.call}`" class="shout font-display">
              <span class="block text-xs font-bold tracking-[0.2em] text-stone-800/70 uppercase">
                {{ pending.who }}
              </span>
              <span class="block text-3xl font-black">{{ pending.call }}</span>
            </div>
          </Transition>
        </div>

        <!-- Hand info -->
        <div
          v-if="envidoText || lastHand"
          class="absolute top-4 right-4 z-10 hidden w-64 flex-col gap-2 text-xs md:flex"
        >
          <div v-if="envidoText" class="info-card">
            <p class="font-semibold text-amber-200">{{ envidoText.head }}</p>
            <p v-for="d in envidoText.decl" :key="d" class="text-stone-300">{{ d }}</p>
          </div>
          <RevealPanel
            v-if="lastHand"
            :key="lastHand.number"
            :hand="lastHand"
            :seat-name="seatName"
            :team-label="teamLabel"
          />
        </div>

        <!-- Me (bottom): played cards, then my hand peeking from the edge -->
        <div class="absolute bottom-0 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center">
          <TransitionGroup
            name="throw-up"
            tag="div"
            class="mb-2 flex min-h-[5.625rem] gap-3 md:min-h-[6.75rem]"
          >
            <TrucoCard
              v-for="p in playedBy(bottomSeat)"
              :key="p.card"
              :card="p.card"
              size="md"
              :highlight="p.highlight"
              :tilt="tiltOf(p.card)"
            />
          </TransitionGroup>
          <TransitionGroup
            v-if="me !== null"
            name="deal"
            tag="div"
            class="flex translate-y-10 items-end justify-center md:translate-y-5"
          >
            <div
              v-for="(c, i) in view.myCards"
              :key="c"
              class="-mx-1.5"
              :style="{ transform: `translateY(${fanLift(i, view.myCards.length)}px)` }"
            >
              <TrucoCard
                :card="c"
                size="lg"
                :playable="playable(c)"
                :tilt="fanTilt(i, view.myCards.length)"
                @play="emit('move', `play_card:${c}`)"
              />
            </div>
          </TransitionGroup>
          <div v-else class="mb-6 flex">
            <div
              v-for="k in view.cardCounts[bottomSeat] ?? 0"
              :key="k"
              class="-ml-4 first:ml-0"
              :style="{
                transform: `rotate(${fanTilt(k - 1, view.cardCounts[bottomSeat] ?? 0)}deg)`,
              }"
            >
              <TrucoCard face-down size="xs" />
            </div>
          </div>
        </div>

        <div class="absolute bottom-5 left-5 z-20 hidden md:block">
          <PlayerBadge
            :name="seatName(bottomSeat)"
            :icon="personalityIcon(bottomSeat)"
            :kind="seatKind(bottomSeat)"
            :team="bottomSeat % 2"
            :active="awaiting.has(bottomSeat) && !snapshot.outcome"
            :mano="view.mano === bottomSeat"
            :you="me !== null && seats[bottomSeat]?.mode !== 'house_ai'"
            :bubble="bubble(bottomSeat)"
            :bubble-key="snapshot.seq"
          />
        </div>

        <div
          class="absolute right-5 bottom-5 z-20 hidden max-w-[16rem] flex-col items-end gap-2 md:flex"
        >
          <p v-if="myTurn && canAct" class="your-turn font-display">{{ t('truco.yourTurn') }}</p>
          <button
            v-for="m in otherMoves"
            :key="m"
            class="act font-display"
            :class="actionClass(m)"
            @click="emit('move', m)"
          >
            {{ moveLabel(m) }}
          </button>
          <slot name="status" />
        </div>
      </div>
    </div>

    <!-- Phones: actions and hand info below the felt -->
    <div class="flex flex-col gap-3 md:hidden">
      <div class="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-2 px-1">
        <PlayerBadge
          :name="seatName(bottomSeat)"
          :icon="personalityIcon(bottomSeat)"
          :kind="seatKind(bottomSeat)"
          :team="bottomSeat % 2"
          :active="awaiting.has(bottomSeat) && !snapshot.outcome"
          :mano="view.mano === bottomSeat"
          :you="me !== null && seats[bottomSeat]?.mode !== 'house_ai'"
        />
        <p v-if="pending" class="pending-chip font-display">
          {{ pending.who }}: {{ pending.call }}
        </p>
        <p v-else-if="myTurn && canAct" class="your-turn font-display">
          {{ t('truco.yourTurn') }}
        </p>
        <p v-else-if="bubble(bottomSeat)" class="said font-display">“{{ bubble(bottomSeat) }}”</p>
      </div>
      <slot name="status" />
      <div v-if="otherMoves.length" class="grid grid-cols-2 gap-2">
        <button
          v-for="m in otherMoves"
          :key="m"
          class="act font-display !min-w-0"
          :class="actionClass(m)"
          @click="emit('move', m)"
        >
          {{ moveLabel(m) }}
        </button>
      </div>
      <div v-if="envidoText" class="info-card text-xs">
        <p class="font-semibold text-amber-200">{{ envidoText.head }}</p>
        <p v-for="d in envidoText.decl" :key="d" class="text-stone-300">{{ d }}</p>
      </div>
      <RevealPanel
        v-if="lastHand"
        :key="`m-${lastHand.number}`"
        :hand="lastHand"
        :seat-name="seatName"
        :team-label="teamLabel"
      />
    </div>
  </div>
</template>

<style scoped>
.scoreboard {
  background: linear-gradient(180deg, #1c1917, #0c0a09);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.06),
    0 10px 30px rgb(0 0 0 / 0.4);
  border: 1px solid rgb(255 255 255 / 0.06);
}
.wood {
  background:
    repeating-linear-gradient(95deg, rgb(255 255 255 / 0.04) 0 2px, transparent 2px 9px),
    linear-gradient(160deg, #7a4a24, #4a2a12 45%, #6b3d1c);
  box-shadow:
    0 30px 60px -15px rgb(0 0 0 / 0.8),
    inset 0 2px 0 rgb(255 255 255 / 0.15),
    inset 0 -3px 0 rgb(0 0 0 / 0.35);
}
.felt {
  background: radial-gradient(ellipse 70% 60% at 50% 50%, #1f8a4c 0%, #146138 45%, #0b3d23 100%);
  box-shadow:
    inset 0 0 0 2px rgb(0 0 0 / 0.35),
    inset 0 0 80px rgb(0 0 0 / 0.55);
}
.felt::before {
  content: '';
  position: absolute;
  inset: 0;
  opacity: 0.18;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)' opacity='0.6'/%3E%3C/svg%3E");
  mix-blend-mode: overlay;
  pointer-events: none;
}
.info-card {
  border-radius: 0.9rem;
  background: rgb(0 0 0 / 0.45);
  padding: 0.6rem 0.75rem;
  backdrop-filter: blur(6px);
  border: 1px solid rgb(255 255 255 / 0.08);
}
.shout {
  border-radius: 1.25rem;
  background: radial-gradient(circle at 30% 20%, #fde68a, #f59e0b);
  color: #1c1917;
  padding: 0.75rem 1.75rem;
  text-align: center;
  box-shadow:
    0 0 0 6px rgb(245 158 11 / 0.25),
    0 20px 40px rgb(0 0 0 / 0.5);
  transform: rotate(-3deg);
}
@media (max-width: 767px) {
  .shout {
    animation: shout-leave 0.35s 1.4s ease-in forwards;
  }
}
@keyframes shout-leave {
  to {
    opacity: 0;
    transform: rotate(-3deg) scale(0.5);
  }
}
.said {
  max-width: 58%;
  border-radius: 0.9rem 0.9rem 0.9rem 0.2rem;
  background: #fffbeb;
  padding: 0.3rem 0.7rem;
  font-size: 0.85rem;
  font-weight: 800;
  line-height: 1.2;
  color: #1c1917;
}
.pending-chip {
  border-radius: 9999px;
  background: radial-gradient(circle at 30% 20%, #fde68a, #f59e0b);
  padding: 0.3rem 0.9rem;
  font-size: 0.95rem;
  font-weight: 900;
  color: #1c1917;
  transform: rotate(-2deg);
  white-space: nowrap;
}
.your-turn {
  border-radius: 9999px;
  background: rgb(0 0 0 / 0.45);
  padding: 0.25rem 0.9rem;
  font-weight: 800;
  color: #fcd34d;
  animation: pulse-turn 1.6s ease-in-out infinite;
}
@keyframes pulse-turn {
  50% {
    box-shadow: 0 0 0 6px rgb(252 211 77 / 0.2);
  }
}
.act {
  min-width: 9rem;
  border-radius: 0.9rem;
  padding: 0.5rem 1.1rem;
  font-size: 1rem;
  font-weight: 800;
  transition:
    transform 0.15s,
    box-shadow 0.15s;
  box-shadow: 0 4px 0 rgb(0 0 0 / 0.35);
}
.act:hover {
  transform: translateY(-2px);
}
.act:active {
  transform: translateY(2px);
  box-shadow: 0 1px 0 rgb(0 0 0 / 0.35);
}
.act-truco {
  background: linear-gradient(180deg, #fbbf24, #d97706);
  color: #1c1917;
}
.act-envido {
  background: linear-gradient(180deg, #a78bfa, #7c3aed);
  color: white;
}
.act-yes {
  background: linear-gradient(180deg, #4ade80, #16a34a);
  color: #052e16;
}
.act-no {
  background: linear-gradient(180deg, #f87171, #dc2626);
  color: white;
}
.act-fold {
  background: #292524;
  color: #d6d3d1;
  box-shadow: 0 4px 0 rgb(0 0 0 / 0.5);
}
.throw-up-enter-active,
.throw-down-enter-active {
  transition: all 0.45s cubic-bezier(0.22, 1.2, 0.36, 1);
}
.throw-up-enter-from {
  opacity: 0;
  transform: translateY(120px) rotate(18deg) scale(1.2);
}
.throw-down-enter-from {
  opacity: 0;
  transform: translateY(-90px) rotate(-18deg) scale(0.8);
}
.deal-enter-active {
  transition: all 0.45s ease-out;
}
.deal-enter-from {
  opacity: 0;
  transform: translateY(-60px) scale(0.7);
}
.deal-leave-active {
  transition: all 0.25s ease-in;
}
.deal-leave-to {
  opacity: 0;
  transform: translateY(-80px);
}
.shout-enter-active {
  transition: all 0.35s cubic-bezier(0.34, 1.7, 0.64, 1);
}
.shout-enter-from {
  opacity: 0;
  transform: rotate(-12deg) scale(0.3);
}
.shout-leave-active {
  transition: all 0.2s;
}
.shout-leave-to {
  opacity: 0;
  transform: scale(1.3);
}
</style>
