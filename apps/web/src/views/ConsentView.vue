<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { malkaUrl } from '../lib/malka';
import { authClient, useSession } from '../stores/session';

/**
 * OAuth consent for MCP clients ("Claude wants to play for you").
 * Reached from /oauth2/authorize with the signed authorization query.
 */
const { t, te } = useI18n();
const route = useRoute();
const router = useRouter();
const session = useSession();

const clientId = computed(() =>
  typeof route.query.client_id === 'string' ? route.query.client_id : '',
);
const scopes = computed(() =>
  (typeof route.query.scope === 'string' ? route.query.scope : '').split(' ').filter(Boolean),
);
const clientName = ref('');
const clientIcon = ref<string | null>(null);
const busy = ref(false);
const error = ref('');

onMounted(async () => {
  if (!session.loggedIn) {
    // Keep the signed query: the login page carries it back into the flow.
    await router.replace({ path: '/login', query: route.query });
    return;
  }
  try {
    const res = await fetch(
      `/api/auth/oauth2/public-client?client_id=${encodeURIComponent(clientId.value)}`,
      {
        credentials: 'include',
      },
    );
    if (res.ok) {
      const c = (await res.json()) as { client_name?: string; logo_uri?: string };
      clientName.value = c.client_name ?? '';
      clientIcon.value = c.logo_uri ?? null;
    }
  } catch {
    // Name is cosmetic.
  }
});

const scopeLabel = (s: string) => (te(`consent.scopes.${s}`) ? t(`consent.scopes.${s}`) : s);
const visibleScopes = computed(() => scopes.value.filter((s) => te(`consent.scopes.${s}`)));

async function decide(accept: boolean) {
  busy.value = true;
  error.value = '';
  try {
    const { data, error: err } = await authClient.oauth2.consent({ accept });
    if (err) throw new Error(err.message ?? t('errors.generic'));
    if (!session.followOAuthRedirect(data)) await router.replace('/agents');
  } catch (e) {
    error.value = e instanceof Error ? e.message : t('errors.generic');
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="mx-auto mt-16 max-w-md px-4">
    <div class="panel p-7">
      <div class="mb-5 flex items-center gap-3">
        <img v-if="clientIcon" :src="clientIcon" alt="" class="h-12 w-12 rounded-xl" />
        <div
          v-else
          class="flex h-12 w-12 items-center justify-center rounded-xl bg-sky-500/20 text-2xl"
        >
          🤖
        </div>
        <span class="text-2xl text-stone-500">→</span>
        <img src="/favicon.svg" alt="" class="h-12 w-12" />
      </div>
      <h1 class="font-display text-2xl font-bold">
        {{ t('consent.title', { client: clientName || t('consent.unknownClient') }) }}
      </h1>
      <p class="mt-2 text-sm text-stone-400">
        {{ t('consent.subtitle', { user: session.user?.name ?? '' }) }}
      </p>
      <ul class="my-5 space-y-2">
        <li v-for="s in visibleScopes" :key="s" class="flex items-start gap-2 text-sm">
          <span class="text-emerald-400">✓</span> {{ scopeLabel(s) }}
        </li>
      </ul>
      <p class="mb-5 rounded-lg bg-white/5 px-3 py-2 text-xs text-stone-400">
        {{ t('consent.youAreDt') }}
      </p>
      <p class="-mt-3 mb-4 text-center text-[0.7rem] text-stone-500">
        {{ t('malka.consent') }}
        <a
          :href="malkaUrl('consent')"
          target="_blank"
          rel="noopener"
          class="text-stone-300 hover:underline"
          >MalkaDigital</a
        >
      </p>
      <p v-if="error" class="mb-3 text-sm text-rose-300">{{ error }}</p>
      <div class="grid grid-cols-2 gap-3">
        <button class="btn-ghost" :disabled="busy" @click="decide(false)">
          {{ t('consent.deny') }}
        </button>
        <button class="btn-primary" :disabled="busy" @click="decide(true)">
          {{ t('consent.allow') }}
        </button>
      </div>
    </div>
  </div>
</template>
