<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import AdsPromo from '../components/AdsPromo.vue';
import FaqList from '../components/FaqList.vue';
import GameCard from '../components/GameCard.vue';
import { GAMES } from '../games';

/** The home page: pick a game and play. Games are listed in games.ts. */
const { t } = useI18n();
</script>

<template>
  <div class="home">
    <header class="home-top">
      <h1>{{ t('home.title') }}</h1>
      <p>{{ t('home.lead') }}</p>
    </header>
    <section class="games" :aria-label="t('home.games')">
      <GameCard v-for="(game, i) in GAMES" :key="game.id" :game="game" :first="i === 0" />
    </section>
    <FaqList from="home.faq" :title="t('home.faqTitle')" />
    <AdsPromo />
  </div>
</template>
