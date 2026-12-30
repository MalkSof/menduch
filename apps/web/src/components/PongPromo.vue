<script setup lang="ts">
import { useI18n } from 'vue-i18n';

/**
 * Ping pong, the game at /ping-pong/ where the phone is the paddle (a static page, hence plain
 * links). index.html repeats this section for readers that do not run scripts.
 */
const { t } = useI18n();
</script>

<template>
  <section class="pong">
    <div class="pong-in">
      <img
        src="/assets/ping-pong/portada-1.webp"
        :alt="t('pong.alt')"
        width="1200"
        height="750"
        loading="lazy"
      />
      <div>
        <h2>{{ t('pong.title') }}</h2>
        <p class="pong-lead">{{ t('pong.lead') }}</p>
        <p>{{ t('pong.text') }}</p>
        <div class="race-cta">
          <a class="race-go" href="/ping-pong/">{{ t('pong.play') }}</a>
          <a class="race-alt" href="/ping-pong/?amigo">{{ t('pong.friend') }}</a>
        </div>
        <p class="pong-phone">{{ t('pong.onPhone') }}</p>
      </div>
    </div>
  </section>
</template>
