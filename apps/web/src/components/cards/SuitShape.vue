<script setup lang="ts">
/**
 * Spanish-deck suit drawn in a 100x100 box, positioned at (x, y) = center with `size`.
 * Renders an SVG <g>, so it must be used inside an <svg>.
 */
const props = withDefaults(
  defineProps<{ suit: string; x?: number; y?: number; size?: number; rotate?: number }>(),
  { x: 50, y: 50, size: 100, rotate: 0 },
);
const s = () => props.size / 100;
</script>

<template>
  <g
    :transform="`translate(${x - size / 2} ${y - size / 2}) scale(${s()}) rotate(${rotate} 50 50)`"
  >
    <!-- ORO: a gold coin with a sun -->
    <template v-if="suit === 'oro'">
      <circle cx="50" cy="50" r="40" fill="#f2c230" stroke="#8a5a00" stroke-width="5" />
      <circle cx="50" cy="50" r="29" fill="#f7d65a" stroke="#b07a0a" stroke-width="3" />
      <g stroke="#b07a0a" stroke-width="3" stroke-linecap="round">
        <line
          v-for="k in 8"
          :key="k"
          x1="50"
          y1="27"
          x2="50"
          y2="20"
          :transform="`rotate(${k * 45} 50 50)`"
        />
      </g>
      <circle cx="50" cy="50" r="11" fill="#e0a516" stroke="#8a5a00" stroke-width="3" />
      <path
        d="M38 36 Q50 30 62 36"
        fill="none"
        stroke="#fff6c8"
        stroke-width="3"
        stroke-linecap="round"
        opacity="0.8"
      />
    </template>

    <!-- COPA: a red chalice with a golden rim -->
    <template v-else-if="suit === 'copa'">
      <path
        d="M22 14 H78 Q78 50 54 58 L54 70 Q66 74 70 86 H30 Q34 74 46 70 L46 58 Q22 50 22 14 Z"
        fill="#c8323c"
        stroke="#6e1018"
        stroke-width="4"
        stroke-linejoin="round"
      />
      <path d="M22 14 H78" stroke="#e8b923" stroke-width="7" stroke-linecap="round" />
      <path d="M30 86 H70" stroke="#e8b923" stroke-width="6" stroke-linecap="round" />
      <ellipse cx="50" cy="64" rx="6" ry="3" fill="#e8b923" />
      <path
        d="M33 24 Q36 42 48 50"
        fill="none"
        stroke="#ff9aa0"
        stroke-width="3"
        stroke-linecap="round"
        opacity="0.7"
      />
    </template>

    <!-- ESPADA: a steel sword with golden guard -->
    <template v-else-if="suit === 'espada'">
      <path
        d="M50 4 L58 18 L58 66 L42 66 L42 18 Z"
        fill="#cfdbe6"
        stroke="#2c4a66"
        stroke-width="3.5"
        stroke-linejoin="round"
      />
      <line x1="50" y1="12" x2="50" y2="64" stroke="#7d97ad" stroke-width="2.5" />
      <rect
        x="26"
        y="64"
        width="48"
        height="8"
        rx="4"
        fill="#e8b923"
        stroke="#7a5200"
        stroke-width="3"
      />
      <rect x="45" y="72" width="10" height="16" fill="#3b6fa0" stroke="#1d3954" stroke-width="3" />
      <circle cx="50" cy="92" r="6" fill="#e8b923" stroke="#7a5200" stroke-width="3" />
    </template>

    <!-- BASTO: a knotty green-brown club -->
    <template v-else>
      <path
        d="M40 92 Q36 60 44 30 Q46 14 56 10 Q68 8 66 24 Q64 44 58 62 Q54 80 56 92 Z"
        fill="#6f8f2f"
        stroke="#2f4210"
        stroke-width="3.5"
        stroke-linejoin="round"
      />
      <path
        d="M44 92 Q42 62 50 30"
        fill="none"
        stroke="#9fbe55"
        stroke-width="3"
        stroke-linecap="round"
        opacity="0.8"
      />
      <circle cx="58" cy="30" r="4.5" fill="#4b6418" />
      <circle cx="50" cy="50" r="4" fill="#4b6418" />
      <circle cx="54" cy="70" r="3.5" fill="#4b6418" />
      <path
        d="M62 22 Q76 18 78 8 Q66 10 62 22 Z"
        fill="#5aa02c"
        stroke="#2f4210"
        stroke-width="2"
      />
      <path
        d="M45 40 Q30 36 26 26 Q38 28 45 40 Z"
        fill="#5aa02c"
        stroke="#2f4210"
        stroke-width="2"
      />
    </template>
  </g>
</template>
