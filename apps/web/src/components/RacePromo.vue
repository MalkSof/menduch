<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';

/**
 * Vuelta Porteña, the racing game at /vuelta-portena/ (a static page, hence plain links).
 * index.html repeats this section for readers that do not run scripts; styles are in style.css.
 */
const { t } = useI18n();
const barrios = [
  ['centro', 'Centro', '5,9'],
  ['palermo', 'Palermo', '5,5'],
  ['recoleta', 'Recoleta', '5,9'],
  ['once', 'Once', '4,3'],
  ['santelmo', 'San Telmo', '5,1'],
  ['belgrano', 'Belgrano', '4,8'],
  ['nunez', 'Núñez', '6,1'],
  ['caballito', 'Caballito', '4,7'],
  ['flores', 'Flores', '3,7'],
  ['devoto', 'Villa Devoto', '4,1'],
  ['delparque', 'Villa del Parque', '4,4'],
  ['paternal', 'Paternal', '3,3'],
  ['retiro', 'Retiro', '3,7'],
  ['barracas', 'Barracas', '5,0'],
  ['villacrespo', 'Villa Crespo', '5,7'],
] as const;
const features = computed(() =>
  [0, 1, 2, 3].map((i) => ({
    title: t(`race.features.${i}.title`),
    text: t(`race.features.${i}.text`),
  })),
);

/** The clip starts after the picture is up, and never for people who asked for less motion or data. */
const clip = ref('');
const playing = ref(false);
onMounted(() => {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (still || connection?.saveData) return;
  clip.value =
    window.innerWidth < 800
      ? '/assets/portada-2/carrera-chico.mp4'
      : '/assets/portada-2/carrera.mp4';
});
</script>

<template>
  <div class="race">
    <section class="race-hero">
      <img
        src="/assets/portada-2/inicio.webp"
        alt=""
        width="1280"
        height="720"
        fetchpriority="high"
      />
      <video
        v-if="clip"
        :src="clip"
        :class="{ on: playing }"
        autoplay
        muted
        loop
        playsinline
        aria-hidden="true"
        @playing="playing = true"
      />
      <div class="race-in">
        <h1>
          <span class="race-title">Vuelta Porteña</span>
          <span class="race-sub">{{ t('race.subtitle') }}</span>
        </h1>
        <p>{{ t('race.text') }}</p>
        <div class="race-cta">
          <a class="race-go" href="/vuelta-portena/">{{ t('race.play') }}</a>
          <a class="race-alt" href="/vuelta-portena/?amigos">{{ t('race.friends') }}</a>
        </div>
      </div>
    </section>
    <!-- Another game, in sight as soon as people scroll. -->
    <slot />
    <section class="race-band">
      <h2>{{ t('race.barriosTitle') }}</h2>
      <ul class="race-map">
        <li v-for="[id, name, km] in barrios" :key="id">
          <a :href="`/vuelta-portena/?barrio=${id}`">
            <img
              :src="`/assets/portada-2/${id}.webp`"
              alt=""
              width="560"
              height="350"
              loading="lazy"
            />
            <span
              ><b>{{ name }}</b> {{ km }} km</span
            >
          </a>
        </li>
      </ul>
    </section>
    <section class="race-band race-how">
      <img
        class="race-phone"
        src="/assets/portada-2/celu.webp"
        :alt="t('race.phoneAlt')"
        width="1000"
        height="462"
        loading="lazy"
      />
      <div>
        <h2>{{ t('race.featuresTitle') }}</h2>
        <dl>
          <div v-for="(f, i) in features" :key="i">
            <dt>{{ f.title }}</dt>
            <dd>{{ f.text }}</dd>
          </div>
        </dl>
      </div>
    </section>
  </div>
</template>
