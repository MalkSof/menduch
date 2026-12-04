<script setup lang="ts">
import { useI18n } from 'vue-i18n';

// The server answers these paths with a 404 status; this is what the visitor sees.
const { t } = useI18n();
</script>

<template>
  <div class="mx-auto max-w-xl px-4 py-20 text-center">
    <p class="font-display text-7xl font-black text-white/10">404</p>
    <h1 class="font-display mt-2 text-3xl font-bold">{{ t('notFound.title') }}</h1>
    <p class="mt-3 text-stone-400">{{ t('notFound.text') }}</p>
    <RouterLink to="/" class="btn-primary mt-8">{{ t('notFound.back') }}</RouterLink>
  </div>
</template>
