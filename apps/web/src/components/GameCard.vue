<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { hrefIn, needsOf, type Game } from '../games';
import { link, locale as lang } from '../lib/locale';

/** One game on the home page. home-html.ts writes the same markup for index.html. */
defineProps<{ game: Game; first?: boolean }>();
const { t } = useI18n();
</script>

<template>
  <!-- Plain links: most games are pages of their own, outside the app. -->
  <article class="game" :class="`game-${game.phone}`" :style="{ '--game': game.color }">
    <a class="game-pic" :href="link(game.href)" tabindex="-1" aria-hidden="true">
      <img
        :src="hrefIn(lang, game.image)"
        alt=""
        width="1200"
        height="750"
        :fetchpriority="first ? 'high' : undefined"
        :loading="first ? undefined : 'lazy'"
      />
    </a>
    <div class="game-in">
      <p
        v-for="(need, on) in needsOf(game)"
        :key="on"
        class="game-needs"
        :class="on === 'phone' ? 'on-phone' : 'not-phone'"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" v-html="need.icon" />{{ need.label[lang] }}
      </p>
      <h3>
        <a :href="link(game.href)">{{ game.name[lang] }}</a>
      </h3>
      <p :class="{ 'not-phone': game.phoneText }">{{ game.text[lang] }}</p>
      <p v-if="game.phoneText" class="on-phone">{{ game.phoneText[lang] }}</p>
      <div class="game-go">
        <a
          class="go"
          :href="link(game.href)"
          :aria-label="`${t('home.play')}: ${game.name[lang]}`"
          >{{ t('home.play') }}</a
        >
        <a v-if="game.phone === 'computer'" class="go-alt on-phone" :href="link(game.href)">{{
          t('home.look')
        }}</a>
        <a
          v-if="game.friendHref"
          class="go-alt"
          :href="link(game.friendHref)"
          :aria-label="`${t('home.friend')}: ${game.name[lang]}`"
          >{{ t('home.friend') }}</a
        >
      </div>
    </div>
  </article>
</template>
