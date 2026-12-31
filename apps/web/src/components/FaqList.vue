<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

/** Questions and answers from the i18n files. `from` is the key of the list: `home.faq`. */
const props = defineProps<{ from: string; title: string }>();
const { t, tm } = useI18n();
const items = computed(() =>
  (tm(props.from) as unknown[]).map((_, i) => ({
    q: t(`${props.from}[${i}].q`),
    a: t(`${props.from}[${i}].a`),
  })),
);
</script>

<template>
  <section class="home-faq">
    <h2>{{ title }}</h2>
    <dl class="faq">
      <div v-for="item in items" :key="item.q">
        <dt>{{ item.q }}</dt>
        <dd>{{ item.a }}</dd>
      </div>
    </dl>
  </section>
</template>
