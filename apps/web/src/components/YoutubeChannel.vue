<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { malkaYoutube } from '../lib/malka';

/** MalkaDigital's YouTube channel. */
const { t } = useI18n();
</script>

<template>
  <a class="canal" :href="malkaYoutube" target="_blank" rel="noopener">
    <svg viewBox="0 0 30 21" aria-hidden="true">
      <rect width="30" height="21" rx="5" fill="#f03" />
      <path d="M12 6v9l8-4.5z" fill="#fff" />
    </svg>
    <span
      ><b>{{ t('malka.youtube') }}</b> {{ t('malka.youtubeText') }}</span
    >
  </a>
</template>
