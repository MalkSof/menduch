<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { link } from '../lib/locale';
import { advertiseWhatsapp } from '../lib/malka';
import MalkaAd from './MalkaAd.vue';
import YoutubeChannel from './YoutubeChannel.vue';

/** Advertising on the home page: the space for other businesses, and the studio that made the site. */
const { t } = useI18n();
</script>

<template>
  <section id="publicitar" class="race-ads mt-14 scroll-mt-20">
    <img
      :src="link('/assets/portada-2/cartel.webp')"
      :alt="t('ads.alt')"
      width="800"
      height="480"
      loading="lazy"
    />
    <div>
      <h2>{{ t('ads.title') }}</h2>
      <p>{{ t('ads.text') }}</p>
      <p class="race-cta">
        <a class="race-go publicita" :href="advertiseWhatsapp" target="_blank" rel="noopener">{{
          t('ads.cta')
        }}</a>
        <a class="race-alt" href="tel:+541149175002">11 4917-5002</a>
      </p>
    </div>
  </section>
  <MalkaAd placement="lobby" class="mt-8" />
  <YoutubeChannel />
</template>
