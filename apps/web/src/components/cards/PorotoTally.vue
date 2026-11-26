<script setup lang="ts">
import { computed } from 'vue';

/**
 * Truco score the way it's kept at the table: groups of five "porotos"
 * (four sides of a square plus the diagonal), split into malas and buenas.
 */
const props = defineProps<{ score: number; target: number; color?: string }>();
const half = computed(() => props.target / 2);
const groups = computed(() => {
  const out: number[] = [];
  for (let left = props.score; left > 0; left -= 5) out.push(Math.min(5, left));
  return out;
});
// Strokes of one group, in drawing order: left, top, right, bottom, diagonal.
const STROKES = [
  [4, 4, 4, 28],
  [4, 4, 28, 4],
  [28, 4, 28, 28],
  [4, 28, 28, 28],
  [4, 28, 28, 4],
];
</script>

<template>
  <div class="flex items-center gap-1.5">
    <template v-for="(n, gi) in groups" :key="gi">
      <span v-if="gi === half / 5" class="mx-1 h-6 w-px bg-white/30" title="buenas" />
      <svg viewBox="0 0 32 32" class="h-5 w-5">
        <line
          v-for="(st, si) in STROKES.slice(0, n)"
          :key="si"
          :x1="st[0]"
          :y1="st[1]"
          :x2="st[2]"
          :y2="st[3]"
          :stroke="color ?? '#fde68a'"
          stroke-width="3.2"
          stroke-linecap="round"
        />
      </svg>
    </template>
    <span v-if="groups.length === 0" class="text-xs text-white/40">—</span>
  </div>
</template>
