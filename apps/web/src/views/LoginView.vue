<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { appConfig } from '../lib/config';
import { useSession } from '../stores/session';

const { t } = useI18n();
const session = useSession();
const router = useRouter();
const route = useRoute();

const mode = ref<'login' | 'register'>('login');
const name = ref('');
const email = ref('');
const password = ref('');
const error = ref('');
const busy = ref(false);

async function google() {
  error.value = '';
  try {
    // Inside an MCP client's OAuth flow we come back here to finish it.
    const next = route.query.client_id
      ? `${route.path}${window.location.search}`
      : typeof route.query.next === 'string'
        ? route.query.next
        : '/';
    await session.signInGoogle(next);
  } catch (err) {
    error.value = err instanceof Error ? err.message : t('errors.generic');
  }
}

async function submit() {
  error.value = '';
  busy.value = true;
  try {
    // During an MCP client's OAuth flow the auth response sends us on to the consent page.
    const redirected =
      mode.value === 'login'
        ? await session.signIn(email.value, password.value)
        : await session.signUp(name.value, email.value, password.value);
    if (redirected) return;
    const next = typeof route.query.next === 'string' ? route.query.next : '/';
    await router.replace(next);
  } catch (err) {
    error.value = err instanceof Error ? err.message : t('errors.generic');
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="mx-auto mt-16 max-w-sm px-4">
    <div class="panel p-6">
      <h1 class="font-display mb-6 text-2xl font-bold">
        {{ mode === 'login' ? t('auth.login') : t('auth.register') }}
      </h1>
      <template v-if="appConfig.google">
        <button type="button" class="google w-full" @click="google">
          <span class="g">G</span> {{ t('auth.google') }}
        </button>
        <p class="my-4 flex items-center gap-3 text-xs text-stone-500">
          <span class="h-px flex-1 bg-white/10" />{{ t('auth.or')
          }}<span class="h-px flex-1 bg-white/10" />
        </p>
      </template>
      <form class="space-y-4" @submit.prevent="submit">
        <div v-if="mode === 'register'">
          <label class="label" for="name">{{ t('auth.name') }}</label>
          <input
            id="name"
            v-model="name"
            class="input"
            required
            maxlength="40"
            autocomplete="nickname"
          />
        </div>
        <div>
          <label class="label" for="email">{{ t('auth.email') }}</label>
          <input
            id="email"
            v-model="email"
            class="input"
            type="email"
            required
            autocomplete="email"
          />
        </div>
        <div>
          <label class="label" for="password">{{ t('auth.password') }}</label>
          <input
            id="password"
            v-model="password"
            class="input"
            type="password"
            required
            minlength="8"
            :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
          />
        </div>
        <p v-if="error" class="rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
          {{ error }}
        </p>
        <button class="btn-primary w-full" :disabled="busy">
          {{ mode === 'login' ? t('auth.submitLogin') : t('auth.submitRegister') }}
        </button>
      </form>
      <button
        class="mt-4 w-full text-center text-sm text-stone-400 hover:text-amber-300"
        @click="mode = mode === 'login' ? 'register' : 'login'"
      >
        {{ mode === 'login' ? t('auth.switchToRegister') : t('auth.switchToLogin') }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.google {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  border-radius: 0.75rem;
  background: #fff;
  padding: 0.6rem 1rem;
  font-weight: 600;
  color: #1f2937;
}
.google:hover {
  background: #f3f4f6;
}
.g {
  font-weight: 800;
  color: #4285f4;
}
</style>
