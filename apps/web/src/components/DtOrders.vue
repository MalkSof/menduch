<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { TrucoOrder } from '@menduch/engines';
import { appConfig } from '../lib/config';
import type { RoomChannel } from '../lib/use-room';

/** The DT's order buttons for a seat played by the house AI. */
const props = defineProps<{ channel: RoomChannel }>();
const { t } = useI18n();

const ORDERS: readonly TrucoOrder[] = [
  'call_envido',
  'call_truco',
  'accept_all',
  'reject_all',
  'fold',
];
const c = props.channel;
const seat = c.mySeatInfo;
const match = c.match;
const coach = c.coach;

const aiPlays = computed(() => seat.value?.mode === 'house_ai');
const myTurn = computed(
  () => seat.value !== null && (match.value?.awaiting.includes(seat.value.index) ?? false),
);
const left = computed(() => coach.value?.remainingLive ?? 0);
/** Orders given in this hand that the AI still has to obey. */
const standing = computed(
  () => new Set((coach.value?.live ?? []).filter((n) => n.order && !n.done).map((n) => n.order)),
);

/** Same pacing as the server (engines `houseThinkFactor`). */
const thinkMs = computed(() => {
  const deciding = Boolean((match.value?.view as { pending?: unknown } | undefined)?.pending);
  const factor = left.value === 0 ? 0.25 : deciding ? 1 : 0.6;
  return Math.round(appConfig.houseThinkMs * factor);
});

/** While it is the AI's turn, an order that cannot be obeyed right now is not offered. */
function possible(order: TrucoOrder): boolean {
  if (!myTurn.value) return true;
  const legal = match.value?.legalMoves ?? [];
  const any = (...moves: string[]) => moves.some((m) => legal.includes(m));
  switch (order) {
    case 'call_envido':
      return any('call:envido', 'call:real_envido');
    case 'call_truco':
      return any('call:truco', 'call:retruco', 'call:vale_cuatro');
    case 'fold':
      return any('fold');
    default:
      return true;
  }
}

const send = (order: TrucoOrder) => c.actions.order(order, t(`dt.orders.${order}`));
const setMode = (mode: 'human' | 'house_ai') =>
  seat.value ? c.actions.setMode(seat.value.index, mode) : undefined;
</script>

<template>
  <div v-if="aiPlays" class="dt w-full md:w-64">
    <div class="mb-2 flex items-center justify-between gap-2">
      <p class="font-display text-sm font-bold text-amber-200">🎙️ {{ t('dt.ordersTitle') }}</p>
      <span class="text-[0.7rem] text-stone-300">
        {{ left ? t('dt.ordersLeft', left) : t('dt.ordersNone') }}
      </span>
    </div>
    <div v-if="myTurn && match" class="mb-2">
      <p class="mb-1 text-[0.7rem] text-amber-100/80">{{ t('dt.thinking') }}</p>
      <div class="h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          :key="match.seq"
          class="bar h-full rounded-full bg-amber-400"
          :style="{ animationDuration: `${thinkMs}ms` }"
        />
      </div>
    </div>
    <div class="grid grid-cols-2 gap-1.5">
      <button
        v-for="o in ORDERS"
        :key="o"
        class="order font-display"
        :class="{ on: standing.has(o) }"
        :disabled="left === 0 || standing.has(o) || !possible(o)"
        @click="send(o)"
      >
        {{ t(`dt.orders.${o}`) }}
      </button>
      <button class="order ghost" @click="setMode('human')">🙋 {{ t('dt.takeControl') }}</button>
    </div>
    <RouterLink
      to="/agents"
      class="mt-2 block text-[0.72rem] leading-snug text-sky-300 underline-offset-2 hover:underline"
    >
      {{ t('dt.ownCta') }} →
    </RouterLink>
  </div>
  <button
    v-else-if="seat?.mode === 'human' && seat.playbook"
    class="order ghost w-full md:w-auto"
    @click="setMode('house_ai')"
  >
    🤖 {{ t('dt.giveBack') }}
  </button>
</template>

<style scoped>
.dt {
  border-radius: 1rem;
  background: rgb(0 0 0 / 0.55);
  padding: 0.7rem;
  box-shadow: inset 0 0 0 1px rgb(252 211 77 / 0.25);
  text-align: left;
}
.order {
  border-radius: 0.7rem;
  background: linear-gradient(180deg, #fde68a, #f59e0b);
  padding: 0.5rem 0.4rem;
  font-size: 0.82rem;
  font-weight: 800;
  line-height: 1.15;
  color: #1c1917;
  box-shadow: 0 3px 0 rgb(0 0 0 / 0.35);
  transition: transform 0.1s;
}
.order:active:not(:disabled) {
  transform: translateY(2px);
}
.order:disabled {
  opacity: 0.4;
}
.order.on {
  background: #16a34a;
  color: #f0fdf4;
  opacity: 1;
}
.order.ghost {
  background: rgb(255 255 255 / 0.08);
  font-family: inherit;
  font-weight: 600;
  color: #e7e5e4;
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.14);
}
.bar {
  transform-origin: left;
  animation: drain linear forwards;
}
@keyframes drain {
  from {
    transform: scaleX(1);
  }
  to {
    transform: scaleX(0);
  }
}
</style>
