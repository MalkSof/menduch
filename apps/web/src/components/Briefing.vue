<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Playbook } from '@menduch/engines';

/** "Charla técnica": the AI asks its DT how to play before sitting at the table. */
defineProps<{ busy?: boolean; error?: string }>();
const emit = defineEmits<{ start: [playbook: Playbook]; close: [] }>();
const { t } = useI18n();

const DIALS = [0, 1, 2] as const;
const VOICES = ['chamuyero', 'picante', 'clasico', 'conservador'] as const;
const bluff = ref<Playbook['bluff']>(2);
const aggression = ref<Playbook['aggression']>(1);
const voice = ref<Playbook['voice']>('chamuyero');

const reply = computed(() =>
  t('dt.briefReply', {
    bluff: t(`dt.bluffSay.${bluff.value}`),
    push: t(`dt.pushSay.${aggression.value}`),
    voice: t(`personality.names.${voice.value}`).toLowerCase(),
  }),
);
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
    @click.self="emit('close')"
  >
    <div
      class="max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-stone-900 p-5 ring-1 ring-white/10 sm:rounded-3xl"
      role="dialog"
      aria-modal="true"
    >
      <div class="mb-4 flex items-center justify-between">
        <h2 class="font-display text-xl font-black text-amber-200">🧑‍🏫 {{ t('dt.briefTitle') }}</h2>
        <button
          class="rounded-full px-2 py-1 text-stone-400 hover:bg-white/10 hover:text-white"
          :aria-label="t('dt.close')"
          @click="emit('close')"
        >
          ✕
        </button>
      </div>

      <div class="mb-4 flex items-start gap-2.5">
        <span class="ai">🤖</span>
        <p class="said">{{ t('dt.briefHello') }}</p>
      </div>

      <div class="space-y-4">
        <div>
          <p class="q">{{ t('dt.qBluff') }}</p>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="d in DIALS"
              :key="d"
              class="chip"
              :class="{ on: bluff === d }"
              @click="bluff = d"
            >
              {{ t(`dt.bluff.${d}`) }}
            </button>
          </div>
        </div>
        <div>
          <p class="q">{{ t('dt.qPush') }}</p>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="d in DIALS"
              :key="d"
              class="chip"
              :class="{ on: aggression === d }"
              @click="aggression = d"
            >
              {{ t(`dt.push.${d}`) }}
            </button>
          </div>
        </div>
        <div>
          <p class="q">{{ t('dt.qVoice') }}</p>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="v in VOICES"
              :key="v"
              class="chip"
              :class="{ on: voice === v }"
              :title="t(`personality.hints.${v}`)"
              @click="voice = v"
            >
              {{ t(`personality.icons.${v}`) }} {{ t(`personality.names.${v}`) }}
            </button>
          </div>
        </div>
      </div>

      <div class="mt-4 flex items-start gap-2.5">
        <span class="ai">🤖</span>
        <p class="said italic">{{ reply }}</p>
      </div>

      <p v-if="error" class="mt-3 rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
        {{ error }}
      </p>

      <button
        class="go font-display mt-5 w-full"
        :disabled="busy"
        @click="emit('start', { bluff, aggression, voice })"
      >
        ▶ {{ t('dt.go') }}
      </button>

      <p class="mt-4 text-center text-xs leading-relaxed text-stone-400">
        {{ t('dt.houseNote') }}
        <RouterLink to="/agents" class="text-sky-300 underline-offset-2 hover:underline">
          {{ t('dt.ownCta') }} →
        </RouterLink>
      </p>
    </div>
  </div>
</template>

<style scoped>
.ai {
  display: flex;
  height: 2.25rem;
  width: 2.25rem;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  background: #0c4a6e;
  font-size: 1.1rem;
  box-shadow: 0 0 0 2px #38bdf8;
}
.said {
  border-radius: 0.25rem 1rem 1rem 1rem;
  background: #fffbeb;
  padding: 0.5rem 0.8rem;
  font-size: 0.95rem;
  font-weight: 600;
  line-height: 1.3;
  color: #1c1917;
}
.q {
  margin-bottom: 0.4rem;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: #d6d3d1;
}
.chip {
  border-radius: 9999px;
  background: rgb(255 255 255 / 0.06);
  padding: 0.45rem 0.95rem;
  font-size: 0.9rem;
  font-weight: 600;
  color: #e7e5e4;
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.14);
  transition: all 0.12s;
}
.chip.on {
  background: #fbbf24;
  color: #1c1917;
  box-shadow: 0 3px 0 rgb(0 0 0 / 0.35);
}
.go {
  border-radius: 1rem;
  background: linear-gradient(180deg, #fbbf24, #d97706);
  padding: 0.8rem 1.5rem;
  font-size: 1.2rem;
  font-weight: 900;
  color: #1c1917;
  box-shadow: 0 5px 0 rgb(0 0 0 / 0.35);
}
.go:disabled {
  opacity: 0.6;
}
</style>
