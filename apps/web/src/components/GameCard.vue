<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { hrefIn, ICONS, needsIcon, PHONE_GROUPS, type Game } from '../games';
import { link, locale as lang } from '../lib/locale';

/** One game on the home page. home-html.ts writes the same markup for index.html. */
const props = defineProps<{ game: Game; first?: boolean }>();
const { t } = useI18n();

/** The clip starts after the picture is up, and never for people who asked for less motion or data. */
const clip = ref('');
const playing = ref(false);
onMounted(() => {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (props.game.clip && !still && !connection?.saveData) clip.value = props.game.clip;
});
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
      <video
        v-if="clip"
        :src="clip"
        :class="{ on: playing }"
        autoplay
        muted
        loop
        playsinline
        @playing="playing = true"
      />
    </a>
    <div class="game-in">
      <h2>
        <a :href="link(game.href)">{{ game.name[lang] }}</a>
      </h2>
      <p :class="{ 'not-phone': game.phoneText }">{{ game.text[lang] }}</p>
      <p v-if="game.phoneText" class="on-phone">{{ game.phoneText[lang] }}</p>
      <p class="game-needs not-phone">
        <svg viewBox="0 0 24 24" aria-hidden="true" v-html="needsIcon(game)" />{{
          game.needs[lang]
        }}
      </p>
      <p class="game-needs on-phone">
        <svg viewBox="0 0 24 24" aria-hidden="true" v-html="ICONS[game.phone]" />{{
          PHONE_GROUPS[game.phone].needs[lang]
        }}
      </p>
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
