<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();

const props = defineProps<{
  name: string;
  /** Personality emoji shown before the name. */
  icon?: string;
  kind: 'human' | 'agent' | 'bot';
  team: number;
  active: boolean;
  mano?: boolean;
  you?: boolean;
  bubble?: string | null;
  bubbleBelow?: boolean;
  bubbleKey?: number;
}>();

const initials = computed(() =>
  props.name
    .split(/\s+/)
    .map((w) => w[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase(),
);
const ring = computed(() =>
  props.team === 0 ? 'from-amber-300 to-amber-600' : 'from-sky-300 to-sky-600',
);
</script>

<template>
  <div class="relative flex items-center gap-2.5">
    <div class="relative">
      <div
        class="rounded-full bg-gradient-to-br p-[3px] shadow-lg transition"
        :class="[ring, active ? 'scale-110 shadow-amber-400/50' : 'opacity-90']"
      >
        <div
          class="flex h-11 w-11 items-center justify-center rounded-full bg-stone-900 font-display text-base font-bold text-stone-100"
        >
          <span v-if="kind === 'bot'">🤖</span>
          <span v-else>{{ initials }}</span>
        </div>
      </div>
      <span
        v-if="active"
        class="absolute -inset-1 animate-ping rounded-full ring-2 ring-amber-300/60"
      />
      <span
        v-if="kind === 'agent'"
        class="absolute -right-1 -bottom-1 rounded-full bg-sky-500 px-1 text-[0.6rem] font-bold text-white ring-2 ring-stone-900"
        >{{ t('room.ai') }}</span
      >
    </div>
    <div class="leading-tight">
      <p class="text-sm font-semibold whitespace-nowrap text-white drop-shadow">
        <span v-if="icon" :title="icon">{{ icon }}</span> {{ name }}
        <span v-if="you" class="text-amber-300">· {{ t('room.you') }}</span>
      </p>
      <p class="flex items-center gap-1.5 text-[0.7rem] text-emerald-100/80">
        <span v-if="mano" class="rounded bg-amber-400/90 px-1.5 py-px font-bold text-stone-900"
          >MANO</span
        >
        <span v-if="active" class="thinking"> <i /><i /><i /> </span>
      </p>
    </div>
    <Transition name="bubble">
      <span
        v-if="bubble"
        :key="bubbleKey"
        class="bubble font-display"
        :class="bubbleBelow ? 'below' : 'above'"
        >{{ bubble }}</span
      >
    </Transition>
  </div>
</template>

<style scoped>
.thinking {
  display: inline-flex;
  gap: 3px;
}
.thinking i {
  width: 5px;
  height: 5px;
  border-radius: 9999px;
  background: #fcd34d;
  animation: blink 1.2s infinite ease-in-out;
}
.thinking i:nth-child(2) {
  animation-delay: 0.15s;
}
.thinking i:nth-child(3) {
  animation-delay: 0.3s;
}
@keyframes blink {
  0%,
  80%,
  100% {
    opacity: 0.25;
    transform: translateY(0);
  }
  40% {
    opacity: 1;
    transform: translateY(-3px);
  }
}
.bubble {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  width: max-content;
  max-width: min(15rem, 64vw);
  text-align: center;
  line-height: 1.2;
  border-radius: 1rem;
  background: #fffbeb;
  color: #1c1917;
  padding: 0.35rem 0.9rem;
  font-size: 1.05rem;
  font-weight: 800;
  box-shadow: 0 10px 25px rgb(0 0 0 / 0.4);
  z-index: 40;
}
@media (max-width: 767px) {
  .bubble {
    font-size: 0.92rem;
  }
}
.bubble.above {
  bottom: calc(100% + 0.6rem);
}
.bubble.below {
  top: calc(100% + 0.6rem);
}
.bubble::after {
  content: '';
  position: absolute;
  left: 50%;
  margin-left: -7px;
  border: 7px solid transparent;
}
.bubble.above::after {
  top: 100%;
  border-top-color: #fffbeb;
}
.bubble.below::after {
  bottom: 100%;
  border-bottom-color: #fffbeb;
}
.bubble-enter-active {
  transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.bubble-enter-from {
  opacity: 0;
  transform: translateX(-50%) scale(0.5);
}
.bubble-leave-active {
  transition: opacity 0.2s;
}
.bubble-leave-to {
  opacity: 0;
}
</style>
