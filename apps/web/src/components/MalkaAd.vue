<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { malkaUrl, malkaWhatsapp, type MalkaPlacement } from '../lib/malka';

/** MalkaDigital's ad. */
defineProps<{ placement: MalkaPlacement }>();
const { t } = useI18n();
</script>

<template>
  <aside class="malka-ad" :data-place="placement">
    <svg viewBox="-73 -73 146 146" aria-hidden="true">
      <circle r="73" fill="#fff" />
      <path d="M-34 40 0-28 35 40" fill="none" stroke="#12d8e8" stroke-width="7" />
      <path d="M-37 40v-58L0 20l39-38v58" fill="none" stroke="#0b4a86" stroke-width="7" />
      <g fill="#0b4a86">
        <circle cx="-37" cy="-21" r="9" />
        <circle cy="-33" r="9" />
        <circle cx="39" cy="-21" r="9" />
      </g>
    </svg>
    <div>
      <p class="malka-title">{{ t('malka.lobbyTitle') }}</p>
      <p>{{ t('malka.lobbyText') }}</p>
    </div>
    <p class="malka-links">
      <a :href="malkaUrl(placement)" target="_blank" rel="noopener">{{ t('malka.lobbyCta') }}</a>
      <a :href="malkaWhatsapp" target="_blank" rel="noopener">{{ t('malka.whatsapp') }}</a>
    </p>
  </aside>
</template>
