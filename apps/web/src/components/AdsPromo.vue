<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import MalkaAd from './MalkaAd.vue';

/** Advertising on the home page: signs inside the racing game, and the studio that made the site. */
const { t } = useI18n();
const whatsapp =
  'https://wa.me/5491169014504?text=Hola%20MalkaDigital%2C%20vengo%20de%20Menduch%20y%20quiero%20publicitar%20mi%20negocio%20en%20Vuelta%20Porte%C3%B1a.';
</script>

<template>
  <section class="race-ads mt-14">
    <img
      src="/assets/portada-2/cartel.webp"
      :alt="t('ads.alt')"
      width="800"
      height="480"
      loading="lazy"
    />
    <div>
      <h2>{{ t('ads.title') }}</h2>
      <p>{{ t('ads.text') }}</p>
      <p class="race-cta">
        <a class="race-go" :href="whatsapp" target="_blank" rel="noopener">{{ t('ads.cta') }}</a>
        <a class="race-alt" href="tel:+541149175002">11 4917-5002</a>
      </p>
    </div>
  </section>
  <MalkaAd placement="lobby" class="mt-8" />
</template>
