<script setup lang="ts">
import { computed, useId } from 'vue';
import FigureArt from './cards/FigureArt.vue';
import SuitShape from './cards/SuitShape.vue';

const props = withDefaults(
  defineProps<{
    card?: string | null;
    faceDown?: boolean;
    size?: 'xs' | 'sm' | 'md' | 'lg';
    playable?: boolean;
    highlight?: 'win' | 'parda' | null;
    /** Slight rotation (degrees), e.g. for cards resting on the table. */
    tilt?: number;
  }>(),
  { card: null, faceDown: false, size: 'md', playable: false, highlight: null, tilt: 0 },
);
defineEmits<{ play: [] }>();

const uid = useId();
const SUIT_NAME: Record<string, string> = {
  espada: 'espada',
  basto: 'basto',
  oro: 'oro',
  copa: 'copa',
};
const INK: Record<string, string> = {
  espada: '#24496b',
  basto: '#3d5a12',
  oro: '#9a6400',
  copa: '#a3202b',
};
const FIGURE: Record<string, 'sota' | 'caballo' | 'rey'> = {
  '10': 'sota',
  '11': 'caballo',
  '12': 'rey',
};

const parsed = computed(() => {
  if (!props.card) return null;
  const [rank, suit] = props.card.split('-');
  return { rank: rank ?? '', suit: suit ?? '' };
});

/** Classic Spanish pip layouts inside the 200x300 card. */
const PIPS: Record<string, [number, number][]> = {
  '1': [[100, 150]],
  '2': [
    [100, 85],
    [100, 215],
  ],
  '3': [
    [100, 75],
    [100, 150],
    [100, 225],
  ],
  '4': [
    [66, 85],
    [134, 85],
    [66, 215],
    [134, 215],
  ],
  '5': [
    [66, 80],
    [134, 80],
    [100, 150],
    [66, 220],
    [134, 220],
  ],
  '6': [
    [66, 75],
    [134, 75],
    [66, 150],
    [134, 150],
    [66, 225],
    [134, 225],
  ],
  '7': [
    [66, 70],
    [134, 70],
    [100, 112],
    [66, 155],
    [134, 155],
    [66, 230],
    [134, 230],
  ],
};
const pips = computed(() => (parsed.value ? (PIPS[parsed.value.rank] ?? []) : []));
const pipSize = computed(() => {
  const r = parsed.value?.rank;
  if (r === '1')
    return parsed.value?.suit === 'espada' || parsed.value?.suit === 'basto' ? 150 : 120;
  if (r === '2' || r === '3') return 62;
  return 52;
});
const figure = computed(() => (parsed.value ? (FIGURE[parsed.value.rank] ?? null) : null));
const ink = computed(() => INK[parsed.value?.suit ?? ''] ?? '#333');
/** Spanish cards mark the suit with breaks in the frame ("pintas"): oro 1, copa 2, espada 3, basto 4. */
const pintas = computed(
  () => ({ oro: 1, copa: 2, espada: 3, basto: 4 })[parsed.value?.suit ?? ''] ?? 0,
);

const width = computed(
  () => ({ xs: 'w-9', sm: 'w-12', md: 'w-[3.75rem] md:w-[4.5rem]', lg: 'w-24' })[props.size],
);
</script>

<template>
  <button
    type="button"
    :disabled="!playable"
    :aria-label="
      parsed && !faceDown
        ? `${parsed.rank} de ${SUIT_NAME[parsed.suit] ?? parsed.suit}`
        : 'carta boca abajo'
    "
    class="card-btn relative shrink-0 select-none"
    :class="[width, playable ? 'is-playable' : 'cursor-default']"
    :style="{ '--tilt': `${tilt}deg` }"
    @click="$emit('play')"
  >
    <svg
      viewBox="0 0 200 300"
      class="block h-auto w-full drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]"
    >
      <defs>
        <linearGradient :id="`paper-${uid}`" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#fffdf5" />
          <stop offset="1" stop-color="#f1e6c8" />
        </linearGradient>
        <pattern
          :id="`back-${uid}`"
          width="20"
          height="20"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="20" height="20" fill="#8e1b2a" />
          <rect width="10" height="10" fill="#a8243a" />
          <circle cx="15" cy="15" r="2.2" fill="#e8b923" opacity="0.55" />
        </pattern>
      </defs>

      <!-- Back -->
      <template v-if="faceDown || !parsed">
        <rect
          x="2"
          y="2"
          width="196"
          height="296"
          rx="16"
          fill="#fdf6e3"
          stroke="#5c0d18"
          stroke-width="3"
        />
        <rect
          x="14"
          y="14"
          width="172"
          height="272"
          rx="10"
          :fill="`url(#back-${uid})`"
          stroke="#e8b923"
          stroke-width="3"
        />
        <circle cx="100" cy="150" r="34" fill="#5c0d18" stroke="#e8b923" stroke-width="4" />
        <text
          x="100"
          y="164"
          text-anchor="middle"
          font-family="Fraunces, Georgia, serif"
          font-size="40"
          font-weight="800"
          fill="#e8b923"
        >
          M
        </text>
      </template>

      <!-- Face -->
      <template v-else>
        <rect
          x="2"
          y="2"
          width="196"
          height="296"
          rx="16"
          :fill="`url(#paper-${uid})`"
          stroke="#b9a77c"
          stroke-width="2.5"
        />
        <!-- frame with pintas (breaks) -->
        <rect
          x="14"
          y="14"
          width="172"
          height="272"
          rx="8"
          fill="none"
          :stroke="ink"
          stroke-width="2.5"
          :stroke-dasharray="pintas ? `${172 / (pintas + 1) - 6} 6` : undefined"
        />
        <!-- corner indices -->
        <text
          x="22"
          y="48"
          font-family="Fraunces, Georgia, serif"
          font-size="36"
          font-weight="800"
          :fill="ink"
        >
          {{ parsed.rank }}
        </text>
        <g transform="rotate(180 100 150)">
          <text
            x="22"
            y="48"
            font-family="Fraunces, Georgia, serif"
            font-size="36"
            font-weight="800"
            :fill="ink"
          >
            {{ parsed.rank }}
          </text>
        </g>

        <template v-if="figure">
          <FigureArt :figure="figure" :suit="parsed.suit" />
        </template>
        <template v-else>
          <SuitShape
            v-for="([x, y], i) in pips"
            :key="i"
            :suit="parsed.suit"
            :x="x"
            :y="y"
            :size="pipSize"
          />
        </template>
      </template>
    </svg>
    <span
      v-if="highlight"
      class="pointer-events-none absolute inset-0 rounded-[0.6rem]"
      :class="highlight === 'win' ? 'win-glow' : 'parda-glow'"
    />
  </button>
</template>

<style scoped>
.card-btn {
  transform: rotate(var(--tilt));
  transition:
    transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1),
    filter 0.2s;
}
.is-playable {
  cursor: pointer;
}
.is-playable:hover {
  transform: translateY(-14px) rotate(var(--tilt)) scale(1.04);
  filter: drop-shadow(0 0 12px rgb(251 191 36 / 0.65));
}
.win-glow {
  box-shadow:
    0 0 0 3px #fbbf24,
    0 0 22px 4px rgb(251 191 36 / 0.55);
}
.parda-glow {
  box-shadow: 0 0 0 3px #a8a29e;
  background: rgb(0 0 0 / 0.12);
}
</style>
