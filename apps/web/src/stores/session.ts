import { oauthProviderClient } from '@better-auth/oauth-provider/client';
import { anonymousClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/vue';
import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { api } from '../lib/api';
import { base, locale } from '../lib/locale';
import { reconnectSocket } from '../lib/socket';

// oauthProviderClient carries the signed OAuth query through sign-in, so an MCP
// client's authorization flow continues after the user logs in.
export const authClient = createAuthClient({
  basePath: '/api/auth',
  plugins: [oauthProviderClient(), anonymousClient()],
});

/** For the rare failure that comes without a reason. */
const sorry = (text: string) => (locale === 'en' ? 'That didn’t work. Try again.' : text);

/** When an OAuth flow is in progress, auth responses tell us where to go next. */
function followOAuthRedirect(data: unknown): boolean {
  const d = data as { redirect?: boolean; url?: string } | null;
  if (d?.redirect && d.url) {
    window.location.href = d.url;
    return true;
  }
  return false;
}

/** "Continuar con Google": the browser leaves for Google and comes back signed in. */
async function signInGoogle(next = '/') {
  const { error } = await authClient.signIn.social({
    provider: 'google',
    callbackURL: `${window.location.origin}${base}${next.replace(/^\//, '')}`,
  });
  if (error) throw new Error(error.message ?? sorry('No se pudo entrar con Google'));
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  /** Guest created by "Jugar ahora" (no email or password yet). */
  isAnonymous?: boolean | null;
}

export const useSession = defineStore('session', () => {
  const user = ref<SessionUser | null>(null);
  const ready = ref(false);
  const loggedIn = computed(() => user.value !== null);

  async function refresh() {
    const res = await api<{ user: SessionUser | null }>('/api/me');
    user.value = res.user;
    ready.value = true;
  }

  async function signIn(email: string, password: string): Promise<boolean> {
    const { data, error } = await authClient.signIn.email({ email, password });
    if (error) throw new Error(error.message ?? sorry('No se pudo iniciar sesión'));
    if (followOAuthRedirect(data)) return true;
    await refresh();
    reconnectSocket();
    return false;
  }

  async function signUp(name: string, email: string, password: string): Promise<boolean> {
    const { data, error } = await authClient.signUp.email({ name, email, password });
    if (error) throw new Error(error.message ?? sorry('No se pudo crear la cuenta'));
    if (followOAuthRedirect(data)) return true;
    await refresh();
    reconnectSocket();
    return false;
  }

  /** "Jugar ahora": play right away as a guest, no sign-up. */
  async function signInGuest() {
    if (user.value) return;
    const { error } = await authClient.signIn.anonymous();
    if (error) throw new Error(error.message ?? sorry('No se pudo entrar como invitado'));
    await refresh();
    reconnectSocket();
  }

  async function signOut() {
    await authClient.signOut();
    user.value = null;
    reconnectSocket();
  }

  return {
    user,
    ready,
    loggedIn,
    refresh,
    signIn,
    signUp,
    signOut,
    signInGuest,
    signInGoogle,
    followOAuthRedirect,
  };
});
