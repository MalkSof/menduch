<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import SiteFooter from './components/SiteFooter.vue';
import { loadConfig } from './lib/config';
import { otherLanguage, remember } from './lib/locale';
import { useSession } from './stores/session';

const { t } = useI18n();
const session = useSession();
const router = useRouter();
const route = useRoute();
void loadConfig();

async function logout() {
  await session.signOut();
  await router.push('/');
}
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <header class="top-0 z-20 border-b border-white/10 bg-stone-950/85 backdrop-blur sm:sticky">
      <nav class="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:gap-6">
        <RouterLink to="/" class="flex items-center gap-2">
          <img src="/favicon.svg" alt="" width="32" height="32" class="h-8 w-8" />
          <span class="font-display text-xl font-bold tracking-tight">Menduch</span>
        </RouterLink>
        <RouterLink
          to="/"
          class="rounded-md px-2 py-1.5 text-base text-stone-300 hover:bg-white/5 max-[400px]:hidden"
          exact-active-class="!text-amber-300"
        >
          {{ t('nav.games') }}
        </RouterLink>
        <RouterLink
          v-if="session.loggedIn && !session.user?.isAnonymous"
          to="/agents"
          class="rounded-md px-2 py-1.5 text-base text-stone-300 hover:bg-white/5"
          active-class="!text-amber-300"
        >
          {{ t('nav.agents') }}
        </RouterLink>
        <div class="ml-auto flex items-center gap-3 text-base">
          <a
            :href="otherLanguage(route.fullPath)"
            :hreflang="t('nav.otherCode')"
            :lang="t('nav.otherCode')"
            :class="{ 'max-sm:hidden': session.loggedIn }"
            class="rounded-md px-2 py-1.5 text-stone-300 ring-1 ring-white/10 hover:text-stone-100"
            @click="remember"
            >{{ t('nav.other') }}</a
          >
          <template v-if="session.loggedIn">
            <span class="hidden text-stone-300 sm:inline">{{ session.user?.name }}</span>
            <RouterLink
              v-if="session.user?.isAnonymous"
              to="/login"
              class="btn-ghost !py-1.5 whitespace-nowrap"
            >
              {{ t('auth.register') }}
            </RouterLink>
            <button v-else class="btn-ghost !py-1.5" @click="logout">{{ t('nav.logout') }}</button>
          </template>
          <RouterLink v-else to="/login" class="btn-ghost !py-1.5 whitespace-nowrap">{{
            t('nav.login')
          }}</RouterLink>
        </div>
      </nav>
    </header>
    <main class="flex-1">
      <RouterView />
    </main>
    <SiteFooter />
  </div>
</template>
