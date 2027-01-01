<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import AdsLine from '../components/AdsLine.vue';
import FaqList from '../components/FaqList.vue';
import GameCard from '../components/GameCard.vue';
import { columnsFor, hrefIn, SECTIONS } from '../games';
import { STEP_ICONS, STEP_PHONE_ICON } from '../home-steps';
import { inApp, offersApp, PLAY_URL } from '../lib/in-app';
import { locale as lang } from '../lib/locale';

/** The home page: pick a game and play. Games are listed in games.ts. */
const { t } = useI18n();

const site = `https://menduch.com${hrefIn(lang, '/')}`;
const whatsapp = computed(
  () => `https://wa.me/?text=${encodeURIComponent(`${t('home.inviteMessage')} ${site}`)}`,
);
const copied = ref(false);
/** A phone opens its list of apps and a computer copies the link; if neither can, WhatsApp opens. */
async function invite() {
  try {
    if (matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ text: t('home.inviteMessage'), url: site });
    } else {
      await navigator.clipboard.writeText(`${t('home.inviteMessage')} ${site}`);
      copied.value = true;
      setTimeout(() => (copied.value = false), 2500);
    }
  } catch (e) {
    if ((e as Error).name !== 'AbortError') location.href = whatsapp.value;
  }
}
</script>

<template>
  <div class="home">
    <header class="home-top">
      <h1>{{ t('home.title') }}</h1>
      <p>{{ t(inApp ? 'home.leadApp' : 'home.lead') }}</p>
      <a v-if="offersApp()" class="go get-app" :href="PLAY_URL">{{ t('home.getApp') }}</a>
    </header>
    <section class="with-camera">
      <h2>
        <span class="not-phone">{{ t('home.camera') }}</span>
        <span class="on-phone">{{ t('home.cameraPhone') }}</span>
      </h2>
      <ol class="steps">
        <li v-for="(icon, i) in STEP_ICONS" :key="i">
          <template v-if="i === 0">
            <svg class="not-phone" viewBox="0 0 64 64" aria-hidden="true" v-html="icon" />
            <svg class="on-phone" viewBox="0 0 64 64" aria-hidden="true" v-html="STEP_PHONE_ICON" />
            <span class="not-phone">{{ t('home.steps[0]') }}</span>
            <span class="on-phone">{{ t('home.stepPhone') }}</span>
          </template>
          <template v-else>
            <svg viewBox="0 0 64 64" aria-hidden="true" v-html="icon" />
            <span>{{ t(`home.steps[${i}]`) }}</span>
          </template>
        </li>
      </ol>
      <div class="games" :style="{ '--cols': columnsFor(SECTIONS.camera.length) }">
        <GameCard v-for="(g, i) in SECTIONS.camera" :key="g.id" :game="g" :first="i === 0" />
      </div>
      <p class="camera-note">
        {{ t('home.private') }}
        <span class="not-phone">{{ t('home.noCamera') }}</span>
        <span class="on-phone">{{ t('home.noCameraPhone') }}</span>
      </p>
    </section>
    <section>
      <h2>
        <span class="not-phone">{{ t('home.more') }}</span>
        <span class="on-phone">{{ t('home.morePhone') }}</span>
      </h2>
      <div class="games" :style="{ '--cols': columnsFor(SECTIONS.more.length) }">
        <template v-for="(g, i) in SECTIONS.more" :key="g.id">
          <h2
            v-if="g.phone === 'computer' && SECTIONS.more[i - 1]?.phone !== 'computer'"
            class="game-group on-phone"
          >
            {{ t('home.computerPhone') }}
          </h2>
          <GameCard :game="g" />
        </template>
      </div>
    </section>
    <section>
      <h2>{{ t('home.withOthers') }}</h2>
      <div class="others">
        <article class="invite">
          <h3>{{ t('home.invite') }}</h3>
          <p>{{ t('home.inviteText') }}</p>
          <a class="go" :href="whatsapp" @click.prevent="invite">{{
            copied ? t('home.inviteCopied') : t('home.inviteGo')
          }}</a>
        </article>
        <article>
          <h3>{{ t('home.together') }}</h3>
          <p class="not-phone">{{ t('home.togetherText') }}</p>
          <p class="on-phone">{{ t('home.togetherPhone') }}</p>
          <a class="go" :href="hrefIn(lang, '/juntos/')">
            <span class="not-phone">{{ t('home.togetherGo') }}</span>
            <span class="on-phone">{{ t('home.togetherPhoneGo') }}</span>
          </a>
        </article>
        <article class="online">
          <h3>{{ t('home.online') }}</h3>
          <p>{{ t('home.onlineText') }}</p>
          <a class="go" :href="hrefIn(lang, '/ping-pong/') + '?online'">{{ t('home.onlineGo') }}</a>
        </article>
      </div>
    </section>
    <FaqList from="home.faq" :title="t('home.faqTitle')" />
    <AdsLine placement="lobby" />
  </div>
</template>
