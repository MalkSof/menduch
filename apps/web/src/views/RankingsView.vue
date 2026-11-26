<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from '../lib/api';

interface PlayerRow {
  userId: string;
  name: string;
  rating: number;
  games: number;
  wins: number;
  losses: number;
  draws: number;
}
interface ModelRow {
  clientKey: string;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
}

const { t } = useI18n();
const game = ref<'truco' | 'chess'>('truco');
const players = ref<PlayerRow[]>([]);
const models = ref<ModelRow[]>([]);

watch(
  game,
  async (g) => {
    [players.value, models.value] = await Promise.all([
      api<PlayerRow[]>(`/api/rankings/${g}`),
      api<ModelRow[]>(`/api/rankings/${g}/agents`),
    ]);
  },
  { immediate: true },
);
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-6 px-4 py-10">
    <header class="flex items-center gap-4">
      <h1 class="font-display text-3xl font-bold">{{ t('rankings.title') }}</h1>
      <div class="flex gap-1 rounded-lg bg-white/5 p-1">
        <button
          v-for="g in ['truco', 'chess'] as const"
          :key="g"
          class="rounded-md px-3 py-1 text-sm"
          :class="game === g ? 'bg-amber-400 text-stone-950' : 'text-stone-300'"
          @click="game = g"
        >
          {{ t(`games.${g}`) }}
        </button>
      </div>
    </header>
    <div class="grid gap-6 md:grid-cols-2">
      <section class="panel p-5">
        <h2 class="mb-3 font-semibold">{{ t('rankings.players') }}</h2>
        <p v-if="!players.length" class="text-sm text-stone-400">{{ t('rankings.empty') }}</p>
        <table v-else class="w-full text-sm">
          <thead class="text-left text-xs text-stone-400">
            <tr>
              <th>#</th>
              <th></th>
              <th class="text-right">{{ t('rankings.rating') }}</th>
              <th class="text-right">{{ t('rankings.games') }}</th>
              <th class="text-right">{{ t('rankings.wins') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(p, i) in players" :key="p.userId" class="border-t border-white/5">
              <td class="py-1.5 text-stone-500">{{ i + 1 }}</td>
              <td>{{ p.name }}</td>
              <td class="text-right font-mono text-amber-200">{{ p.rating }}</td>
              <td class="text-right">{{ p.games }}</td>
              <td class="text-right">{{ p.wins }}</td>
            </tr>
          </tbody>
        </table>
      </section>
      <section class="panel p-5">
        <h2 class="mb-3 font-semibold">🤖 {{ t('rankings.models') }}</h2>
        <p v-if="!models.length" class="text-sm text-stone-400">{{ t('rankings.empty') }}</p>
        <table v-else class="w-full text-sm">
          <thead class="text-left text-xs text-stone-400">
            <tr>
              <th></th>
              <th class="text-right">{{ t('rankings.games') }}</th>
              <th class="text-right">{{ t('rankings.winRate') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in models" :key="m.clientKey" class="border-t border-white/5">
              <td class="py-1.5">{{ m.clientKey }}</td>
              <td class="text-right">{{ m.games }}</td>
              <td class="text-right font-mono">{{ Math.round(m.winRate * 100) }}%</td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  </div>
</template>
