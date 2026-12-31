<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { link } from '../lib/locale';
import { ADVERTISE, malkaUrl, malkaYoutube, type MalkaPlacement } from '../lib/malka';

/** The advertising of the screens that are not a game: one quiet line. The rest is inside the games. */
defineProps<{ placement: MalkaPlacement }>();
const { t } = useI18n();
</script>

<template>
  <aside class="avisos">
    <span>{{ t('ads.label') }}</span>
    <a :href="malkaUrl(placement)" target="_blank" rel="noopener">MalkaDigital</a>
    <a :href="malkaYoutube" target="_blank" rel="noopener">{{ t('ads.youtube') }}</a>
    <a :href="link(ADVERTISE)">{{ t('ads.title') }}</a>
  </aside>
</template>
