<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { setLocale } from './i18n';
import { loadConfig } from './lib/config';
import { malkaUrl } from './lib/malka';
import { useSession } from './stores/session';

const { t, locale } = useI18n();
const session = useSession();
const router = useRouter();
void loadConfig();

/** Static pages in Spanish (apps/web/public). */
const guides = [
  ['/como-jugar-al-truco/', 'Cómo jugar al truco'],
  ['/valor-de-las-cartas-del-truco/', 'Valor de las cartas'],
  ['/como-se-cuenta-el-envido/', 'Cómo se cuenta el envido'],
  ['/truco-con-inteligencia-artificial/', 'Truco con IA'],
  ['/truco-con-chatgpt-y-claude/', 'Truco con ChatGPT o Claude'],
  ['/vuelta-portena/', 'Carreras: Vuelta Porteña'],
  ['/ping-pong/', 'Ping pong con el celu'],
  ['/juego-de-carreras-buenos-aires/', 'Juego de carreras por Buenos Aires'],
  ['/buenos-aires-en-3d/', 'Cómo hicimos Buenos Aires en 3D'],
  ['/acerca/', 'Acerca de Menduch'],
] as const;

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
        <div class="hidden items-center gap-1 text-sm sm:flex">
          <a href="/vuelta-portena/" class="race-nav">Vuelta Porteña</a>
          <a href="/ping-pong/" class="race-nav pong-nav">Ping pong</a>
          <RouterLink
            to="/"
            class="rounded-md px-3 py-1.5 text-stone-300 hover:bg-white/5"
            exact-active-class="!text-amber-300"
          >
            {{ t('nav.rooms') }}
          </RouterLink>
          <RouterLink
            to="/agents"
            class="rounded-md px-3 py-1.5 text-stone-300 hover:bg-white/5"
            active-class="!text-amber-300"
          >
            {{ t('nav.agents') }}
          </RouterLink>
          <RouterLink
            to="/rankings"
            class="rounded-md px-3 py-1.5 text-stone-300 hover:bg-white/5"
            active-class="!text-amber-300"
          >
            {{ t('nav.rankings') }}
          </RouterLink>
        </div>
        <!-- With a session the buttons on the right take this space. -->
        <a
          v-if="!session.loggedIn"
          href="/ping-pong/"
          class="race-nav pong-nav text-sm whitespace-nowrap sm:hidden"
          >Ping pong</a
        >
        <div class="ml-auto flex items-center gap-3 text-sm">
          <button
            class="rounded-md px-2 py-1 text-xs text-stone-400 ring-1 ring-white/10 hover:text-stone-100"
            @click="setLocale(locale === 'es' ? 'en' : 'es')"
          >
            {{ locale === 'es' ? 'EN' : 'ES' }}
          </button>
          <template v-if="session.loggedIn">
            <span class="hidden text-stone-300 sm:inline">{{ session.user?.name }}</span>
            <RouterLink
              v-if="session.user?.isAnonymous"
              to="/login"
              class="btn-primary !py-1.5 whitespace-nowrap"
            >
              {{ t('auth.register') }}
            </RouterLink>
            <button v-else class="btn-ghost !py-1.5" @click="logout">{{ t('nav.logout') }}</button>
          </template>
          <RouterLink v-else to="/login" class="btn-primary !py-1.5">{{
            t('nav.login')
          }}</RouterLink>
        </div>
      </nav>
    </header>
    <main class="flex-1">
      <RouterView />
    </main>
    <footer class="border-t border-white/5 px-4 py-5 text-center text-xs text-stone-500">
      <nav class="mb-3 flex flex-wrap justify-center gap-x-5 text-sm text-stone-300 sm:hidden">
        <RouterLink to="/" class="inline-block px-1 py-2.5 hover:text-amber-300">{{
          t('nav.rooms')
        }}</RouterLink>
        <RouterLink to="/agents" class="inline-block px-1 py-2.5 hover:text-amber-300">{{
          t('nav.agents')
        }}</RouterLink>
        <RouterLink to="/rankings" class="inline-block px-1 py-2.5 hover:text-amber-300">{{
          t('nav.rankings')
        }}</RouterLink>
      </nav>
      <nav class="mb-2 flex flex-wrap justify-center gap-x-4 text-stone-400">
        <a
          v-for="[href, label] in guides"
          :key="href"
          :href="href"
          class="inline-block py-1.5 hover:text-amber-300"
          >{{ label }}</a
        >
      </nav>
      {{ t('malka.madeBy') }}
      <a
        :href="malkaUrl('footer')"
        target="_blank"
        rel="noopener"
        class="inline-block py-1.5 font-semibold text-stone-300 underline-offset-4 hover:text-amber-300 hover:underline"
        >MalkaDigital</a
      >
      <span class="hidden sm:inline"> · {{ t('malka.tagline') }}</span>
    </footer>
  </div>
</template>
