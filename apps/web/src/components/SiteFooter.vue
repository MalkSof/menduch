<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { GAMES, GUIDES } from '../games';
import { link, locale as lang, otherLanguage, remember } from '../lib/locale';
import { ADVERTISE, malkaUrl, malkaYoutube } from '../lib/malka';

/** home-html.ts writes the same links for index.html. */
const { t } = useI18n();
const route = useRoute();
</script>

<template>
  <footer class="foot">
    <div class="foot-in">
      <nav :aria-label="t('foot.games')">
        <h2>{{ t('foot.games') }}</h2>
        <a v-for="g in GAMES" :key="g.id" :href="link(g.href)">{{ g.name[lang] }}</a>
      </nav>
      <nav :aria-label="t('foot.guides')">
        <h2>{{ t('foot.guides') }}</h2>
        <a v-for="[href, label] in GUIDES" :key="href" :href="link(href)">{{ label[lang] }}</a>
      </nav>
      <nav aria-label="Menduch">
        <h2>Menduch</h2>
        <a :href="link('/acerca/')">{{ t('foot.about') }}</a>
        <a :href="link('/privacidad/')">{{ t('foot.privacy') }}</a>
        <RouterLink to="/rankings">{{ t('foot.rankings') }}</RouterLink>
        <RouterLink to="/agents">{{ t('trucoPage.ownCta') }}</RouterLink>
        <a :href="link(ADVERTISE)">{{ t('ads.title') }}</a>
        <a
          :href="otherLanguage(route.fullPath)"
          :hreflang="t('nav.otherCode')"
          :lang="t('nav.otherCode')"
          @click="remember"
          >{{ t('nav.other') }}</a
        >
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
