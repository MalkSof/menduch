<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import AdsLine from '../components/AdsLine.vue';
import FaqList from '../components/FaqList.vue';
import GameCard from '../components/GameCard.vue';
import { GAMES, hrefIn, phoneGroup } from '../games';
import { locale as lang } from '../lib/locale';

/** The home page: pick a game and play. Games are listed in games.ts. */
const { t } = useI18n();
</script>

<template>
  <div class="home">
    <header class="home-top">
      <h1>{{ t('home.title') }}</h1>
      <p>{{ t('home.lead') }}</p>
    </header>
    <section class="together">
      <div>
        <h2>{{ t('home.together') }}</h2>
        <p class="not-phone">{{ t('home.togetherText') }}</p>
        <p class="on-phone">{{ t('home.togetherPhone') }}</p>
      </div>
      <a class="go" :href="hrefIn(lang, '/juntos/')">
        <span class="not-phone">{{ t('home.togetherGo') }}</span>
        <span class="on-phone">{{ t('home.togetherPhoneGo') }}</span>
      </a>
    </section>
    <section class="together online">
      <div>
        <h2>{{ t('home.online') }}</h2>
        <p>{{ t('home.onlineText') }}</p>
      </div>
      <a class="go" :href="hrefIn(lang, '/ping-pong/') + '?online'">{{ t('home.onlineGo') }}</a>
    </section>
    <section class="games" :aria-label="t('home.games')">
      <template v-for="(game, i) in GAMES" :key="game.id">
        <p v-if="phoneGroup(i)" class="game-group on-phone">{{ phoneGroup(i)![lang] }}</p>
        <GameCard :game="game" :first="i === 0" />
      </template>
    </section>
    <FaqList from="home.faq" :title="t('home.faqTitle')" />
    <AdsLine placement="lobby" />
  </div>
</template>
