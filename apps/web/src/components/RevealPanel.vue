<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { truco } from '@menduch/engines';
import TrucoCard from './TrucoCard.vue';

/**
 * "La revelación": once a hand ends, everyone's cards and who bluffed,
 * who sold a farol and who backed down holding the ace.
 */
const props = defineProps<{
  hand: truco.HandSummary;
  seatName: (seat: number) => string;
  teamLabel: (team: number) => string;
}>();
const { t, te } = useI18n();

const moveLabel = (m: string) => (te(`truco.moves.${m}`) ? t(`truco.moves.${m}`) : m);
function cardLabel(c: string): string {
  const [rank = '', suit = ''] = c.split('-');
  return t('truco.card', { rank, suit: t(`truco.suits.${suit}`) });
}

const ICONS: Record<truco.HighlightKind, string> = {
  envido_bluff: '🤥',
  truco_bluff: '🃏',
  bluff_won: '😎',
  scared: '😱',
};

function describe(h: truco.HandHighlight): string {
  switch (h.kind) {
    case 'envido_bluff':
      return t('reveal.envido_bluff', { n: h.envido ?? 0 });
    case 'truco_bluff':
      return t('reveal.truco_bluff', { move: moveLabel(h.move) });
    case 'bluff_won':
      return t('reveal.bluff_won', { move: moveLabel(h.move) });
    case 'scared':
      return t('reveal.scared', { card: cardLabel(h.card ?? '') });
  }
}

const scored = computed(() =>
  props.hand.scored.map(
    (e) => `${e.kind === 'truco' ? '🏁' : '✨'} +${e.points} ${props.teamLabel(e.team)}`,
  ),
);
</script>

<template>
  <div class="reveal rounded-2xl p-3 text-xs">
    <p class="font-display mb-2 flex items-center justify-between text-sm font-bold text-amber-200">
      👁️ {{ t('reveal.title') }}
      <span class="font-sans text-[0.7rem] font-normal text-stone-300">{{
        scored.join(' · ')
      }}</span>
    </p>
    <div v-if="hand.revealed" class="mb-2 space-y-1.5">
      <div v-for="(cards, seat) in hand.revealed" :key="seat" class="flex items-center gap-1.5">
        <span class="w-16 truncate text-stone-300">{{ seatName(seat) }}</span>
        <TrucoCard v-for="c in cards" :key="c" :card="c" size="xs" />
      </div>
    </div>
    <ul v-if="hand.highlights.length" class="space-y-1">
      <li v-for="(h, i) in hand.highlights" :key="i" class="highlight">
        {{ ICONS[h.kind] }} <b>{{ seatName(h.seat) }}</b> {{ describe(h) }}
      </li>
    </ul>
    <p v-else-if="hand.revealed" class="text-stone-400">{{ t('reveal.honest') }}</p>
    <p v-if="hand.foldedBy !== null" class="mt-1 text-stone-400">
      {{ seatName(hand.foldedBy) }} {{ t('truco.folded') }}
    </p>
  </div>
</template>

<style scoped>
.reveal {
  background: rgb(0 0 0 / 0.55);
  backdrop-filter: blur(6px);
  border: 1px solid rgb(252 211 77 / 0.25);
  box-shadow: 0 10px 30px rgb(0 0 0 / 0.4);
  animation: reveal-in 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.highlight {
  border-radius: 0.5rem;
  background: rgb(252 211 77 / 0.1);
  padding: 0.2rem 0.45rem;
  color: #fef3c7;
}
@keyframes reveal-in {
  from {
    opacity: 0;
    transform: translateY(-8px) scale(0.96);
  }
}
</style>
