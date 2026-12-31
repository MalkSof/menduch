<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Game } from '../games';

/** One game on the home page. home-html.ts writes the same markup for index.html. */
const props = defineProps<{ game: Game; first?: boolean }>();
const { t, locale } = useI18n();
const lang = computed(() => (locale.value === 'en' ? 'en' : 'es'));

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
  <article class="game" :style="{ '--game': game.color }">
    <a class="game-pic" :href="game.href" tabindex="-1" aria-hidden="true">
      <img
        :src="game.image"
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
      <h2>{{ game.name[lang] }}</h2>
      <p>{{ game.text[lang] }}</p>
      <p class="game-needs">{{ game.needs[lang] }}</p>
      <div class="game-go">
        <a class="go" :href="game.href" :aria-label="`${t('home.play')}: ${game.name[lang]}`">{{
          t('home.play')
        }}</a>
        <a
          v-if="game.friendHref"
          class="go-alt"
          :href="game.friendHref"
          :aria-label="`${t('home.friend')}: ${game.name[lang]}`"
          >{{ t('home.friend') }}</a
        >
      </div>
    </div>
  </article>
</template>
