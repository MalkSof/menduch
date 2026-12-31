<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { compare, duelOf, keepDuel, writeDare, type Score } from '../lib/dare';
import { hit } from '../lib/hit';
import { base } from '../lib/locale';

/** Under the result of a truco match against the machine: who did better, and the dare to send. */
const props = defineProps<{ roomId: string; score: Score }>();
const { t } = useI18n();
const duel = duelOf(props.roomId);
const verdict = computed(() => (duel?.dare ? compare(props.score, duel.dare) : null));

const whatsapp = computed(() => {
  const { mine, theirs } = props.score;
  const text = t(mine > theirs ? 'dare.sendWon' : 'dare.sendLost', { mine, theirs });
  const to = `${window.location.origin}${base.slice(0, -1)}${writeDare({ mine, theirs, rival: duel?.rival ?? 0 })}`;
  return `https://wa.me/?text=${encodeURIComponent(`${text} ${to}`)}`;
});

onMounted(() => {
  // On a phone the last card is played far below the result.
  if (duel) window.scrollTo({ top: 0, behavior: 'smooth' });
  if (!duel?.dare || duel.told) return;
  hit('/truco/reto-jugado');
  keepDuel(props.roomId, { ...duel, told: true });
});
</script>

<template>
  <div v-if="duel" class="panel mb-4 grid gap-3 p-5 text-center">
    <template v-if="verdict && duel.dare">
      <p class="font-display text-2xl font-bold text-amber-200">{{ t(`dare.${verdict}`) }}</p>
      <p class="text-lg">
        {{ t('dare.theirs', { mine: duel.dare.mine, theirs: duel.dare.theirs }) }}
      </p>
    </template>
    <RouterLink
      v-if="verdict === 'behind' && duel.dare"
      class="go justify-self-center"
      :to="writeDare(duel.dare)"
      >{{ t('dare.again') }}</RouterLink
    >
    <a
      v-else
      class="go justify-self-center"
      :href="whatsapp"
      target="_blank"
      rel="noopener"
      @click="hit('/truco/reto')"
      >{{ t('dare.send') }}</a
    >
  </div>
</template>
