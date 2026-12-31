<script setup lang="ts">
import { computed, ref } from 'vue';

/** One column per day. Pointing at a day, or tapping it, says its number in words. */
const props = defineProps<{
  title: string;
  days: { key: string; label: string; value: number }[];
  /** "12 personas", for the day being pointed at. */
  say: (n: number) => string;
}>();
const picked = ref<number | null>(null);
const top = computed(() => Math.max(1, ...props.days.map((d) => d.value)));
/** The day pointed at; else the best one, so that the scale can be read. */
const shown = computed(() => {
  const best = props.days.findIndex((d) => d.value === top.value);
  return props.days[picked.value ?? best];
});
</script>

<template>
  <figure>
    <figcaption class="flex flex-wrap items-baseline justify-between gap-x-3">
      <span class="font-semibold">{{ title }}</span>
      <span class="text-sm text-stone-300" aria-live="polite">
        <template v-if="shown">{{ shown.label }}: {{ say(shown.value) }}</template>
      </span>
    </figcaption>
    <div class="mt-3 flex h-32 border-b border-white/15" @mouseleave="picked = null">
      <button
        v-for="(d, i) in days"
        :key="d.key"
        type="button"
        class="flex h-full min-w-0 flex-1 items-end justify-center px-px"
        :aria-label="`${d.label}: ${say(d.value)}`"
        @mouseenter="picked = i"
        @focus="picked = i"
        @click="picked = i"
      >
        <span
          class="block w-full max-w-6 rounded-t"
          :class="d === shown ? 'bg-amber-300' : 'bg-amber-500/70'"
          :style="{ height: `${(d.value / top) * 100}%`, minHeight: d.value ? '3px' : '0' }"
        />
      </button>
    </div>
    <div class="mt-1 flex justify-between text-xs text-stone-400">
      <span>{{ days[0]?.label }}</span>
      <span>{{ days.at(-1)?.label }}</span>
    </div>
  </figure>
</template>
