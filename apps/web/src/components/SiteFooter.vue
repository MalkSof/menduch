<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { GAMES, GUIDES } from '../games';
import { malkaUrl, malkaYoutube } from '../lib/malka';

/** home-html.ts writes the same links for index.html. */
const { t, locale } = useI18n();
const lang = computed(() => (locale.value === 'en' ? 'en' : 'es'));
</script>

<template>
  <footer class="foot">
    <div class="foot-in">
      <nav :aria-label="t('foot.games')">
        <h2>{{ t('foot.games') }}</h2>
        <a v-for="g in GAMES" :key="g.id" :href="g.href">{{ g.name[lang] }}</a>
      </nav>
      <nav :aria-label="t('foot.guides')">
        <h2>{{ t('foot.guides') }}</h2>
        <a v-for="[href, label] in GUIDES" :key="href" :href="href">{{ label }}</a>
      </nav>
      <nav aria-label="Menduch">
        <h2>Menduch</h2>
        <a href="/acerca/">{{ t('foot.about') }}</a>
        <RouterLink to="/rankings">{{ t('foot.rankings') }}</RouterLink>
        <RouterLink to="/agents">{{ t('trucoPage.ownCta') }}</RouterLink>
        <RouterLink to="/#publicitar">{{ t('ads.title') }}</RouterLink>
      </nav>
    </div>
    <p class="foot-made">
      {{ t('malka.madeBy') }}
      <a
        :href="malkaUrl('footer')"
        target="_blank"
        rel="noopener"
        class="font-semibold text-stone-200"
        >MalkaDigital</a
      >
      · {{ t('malka.tagline') }} ·
      <a :href="malkaYoutube" target="_blank" rel="noopener" class="font-semibold text-stone-200"
        >YouTube</a
      >
    </p>
  </footer>
</template>
