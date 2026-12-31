<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import AdsPromo from '../components/AdsPromo.vue';
import FaqList from '../components/FaqList.vue';
import GameCard from '../components/GameCard.vue';
import { GAMES, phoneGroup } from '../games';

/** The home page: pick a game and play. Games are listed in games.ts. */
const { t, locale } = useI18n();
const lang = computed(() => (locale.value === 'en' ? 'en' : 'es'));
</script>

<template>
  <div class="home">
    <header class="home-top">
      <h1>{{ t('home.title') }}</h1>
      <p>{{ t('home.lead') }}</p>
    </header>
    <section class="games" :aria-label="t('home.games')">
      <template v-for="(game, i) in GAMES" :key="game.id">
        <p v-if="phoneGroup(i)" class="game-group on-phone">{{ phoneGroup(i)![lang] }}</p>
        <GameCard :game="game" :first="i === 0" />
      </template>
    </section>
    <FaqList from="home.faq" :title="t('home.faqTitle')" />
    <AdsPromo />
  </div>
</template>
