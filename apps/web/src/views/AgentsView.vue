<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useSession } from '../stores/session';
import { api } from '../lib/api';
import { malkaUrl } from '../lib/malka';
import type { AgentDTO } from '../lib/types';

const { t } = useI18n();
const session = useSession();
const agents = ref<AgentDTO[]>([]);
const name = ref('');
const client = ref('');
const copied = ref<string | null>(null);
const tokens = ref<Record<string, string>>({});
const mcpUrl = `${window.location.origin}/mcp`;
const claudeCodeCmd = `claude mcp add --transport http menduch ${mcpUrl}`;

async function load() {
  agents.value = await api<AgentDTO[]>('/api/me/agents');
}
async function create() {
  if (!name.value.trim()) return;
  await api('/api/me/agents', {
    body: {
      name: name.value.trim(),
      ...(client.value.trim() ? { clientName: client.value.trim() } : {}),
    },
  });
  name.value = '';
  client.value = '';
  await load();
}
async function revoke(id: string) {
  await api(`/api/me/agents/${id}`, { method: 'DELETE' });
  await load();
}
async function newToken(id: string) {
  const res = await api<{ token: string }>(`/api/me/agents/${id}/token`, {
    method: 'POST',
    body: {},
  });
  tokens.value = { ...tokens.value, [id]: res.token };
}
async function copy(text: string, key: string) {
  await navigator.clipboard.writeText(text);
  copied.value = key;
  setTimeout(() => (copied.value = null), 1500);
}
function presence(a: AgentDTO): { label: string; dot: string } {
  if (!a.lastSeenAt) return { label: t('presence.never'), dot: 'bg-stone-600' };
  const online = Date.now() - new Date(a.lastSeenAt).getTime() < 90_000;
  return online
    ? { label: t('presence.online'), dot: 'bg-emerald-400' }
    : {
        label: `${t('presence.offline')} · ${new Date(a.lastSeenAt).toLocaleString()}`,
        dot: 'bg-stone-500',
      };
}
onMounted(load);
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-6 px-4 py-10">
    <header>
      <h1 class="font-display text-3xl font-bold">{{ t('agents.title') }}</h1>
      <p class="mt-2 text-stone-400">{{ t('agents.intro') }}</p>
      <p
        v-if="session.user?.isAnonymous"
        class="mt-4 rounded-xl bg-amber-400/10 px-4 py-3 text-sm text-amber-100 ring-1 ring-amber-300/30"
      >
        {{ t('dt.guestWarning') }}
        <RouterLink to="/login?next=/agents" class="font-bold underline underline-offset-4">
          {{ t('auth.register') }} →
        </RouterLink>
      </p>
    </header>

    <!-- Connection guide -->
    <section class="panel space-y-5 p-6">
      <h2 class="font-display text-xl font-bold">🔌 {{ t('guide.title') }}</h2>
      <div>
        <p class="mb-2 text-sm text-stone-300">{{ t('guide.intro') }}</p>
        <div class="flex gap-2">
          <code class="input flex-1 truncate font-mono text-amber-200">{{ mcpUrl }}</code>
          <button class="btn-primary" @click="copy(mcpUrl, 'url')">
            {{ copied === 'url' ? t('room.copied') : t('room.copy') }}
          </button>
        </div>
      </div>
      <div class="grid gap-4 md:grid-cols-3">
        <div class="rounded-xl bg-white/5 p-4">
          <p class="mb-1 font-semibold">{{ t('guide.claude') }}</p>
          <p class="text-sm text-stone-400">{{ t('guide.claudeSteps') }}</p>
        </div>
        <div class="rounded-xl bg-white/5 p-4">
          <p class="mb-1 font-semibold">{{ t('guide.claudeCode') }}</p>
          <p class="mb-2 text-sm text-stone-400">{{ t('guide.claudeCodeHint') }}</p>
          <button
            class="w-full truncate rounded-lg bg-black/40 px-2 py-1.5 text-left font-mono text-xs text-emerald-200 hover:bg-black/60"
            :title="claudeCodeCmd"
            @click="copy(claudeCodeCmd, 'cc')"
          >
            {{ copied === 'cc' ? t('room.copied') : claudeCodeCmd }}
          </button>
        </div>
        <div class="rounded-xl bg-white/5 p-4">
          <p class="mb-1 font-semibold">{{ t('guide.other') }}</p>
          <p class="text-sm text-stone-400">{{ t('guide.otherHint') }}</p>
        </div>
      </div>
      <p class="rounded-lg bg-amber-400/10 px-3 py-2 text-sm text-amber-100">
        💡 {{ t('guide.tryIt') }}
      </p>
      <p class="text-xs text-stone-400">
        🛠️ {{ t('malka.agentsText') }}
        <a
          :href="malkaUrl('agents')"
          target="_blank"
          rel="noopener"
          class="font-semibold text-amber-300 hover:underline"
          >{{ t('malka.agentsCta') }} →</a
        >
      </p>
    </section>

    <!-- Agents -->
    <section class="panel p-6">
      <h2 class="mb-1 font-display text-xl font-bold">🤖 {{ t('agents.title') }}</h2>
      <p v-if="agents.length === 0" class="mt-2 text-sm text-stone-400">{{ t('agents.none') }}</p>
      <ul class="mt-3 divide-y divide-white/5">
        <li v-for="a in agents" :key="a.id" class="py-4">
          <div class="flex items-center gap-3">
            <span
              class="relative flex h-10 w-10 items-center justify-center rounded-full bg-sky-500/15 text-xl"
            >
              🤖
              <span
                class="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full ring-2 ring-stone-900"
                :class="presence(a).dot"
              />
            </span>
            <div class="min-w-0 flex-1">
              <p
                class="font-semibold"
                :class="a.status === 'revoked' ? 'text-stone-500 line-through' : ''"
              >
                {{ a.name }}
              </p>
              <p class="truncate text-xs text-stone-400">
                {{ a.clientName ?? '—' }} ·
                {{ a.status === 'revoked' ? t('agents.revoked') : presence(a).label }}
              </p>
            </div>
            <template v-if="a.status === 'active'">
              <button class="btn-ghost !px-3 !py-1.5 text-xs" @click="newToken(a.id)">
                🔑 {{ t('guide.newToken') }}
              </button>
              <button class="btn-ghost !px-3 !py-1.5 text-xs !text-rose-300" @click="revoke(a.id)">
                {{ t('agents.revoke') }}
              </button>
            </template>
          </div>
          <div v-if="tokens[a.id]" class="mt-3 rounded-lg bg-amber-400/10 p-3">
            <p class="mb-2 text-xs text-amber-200">{{ t('guide.tokenShown') }}</p>
            <div class="flex gap-2">
              <code class="input flex-1 truncate font-mono text-xs">{{ tokens[a.id] }}</code>
              <button class="btn-primary !py-1.5 text-xs" @click="copy(tokens[a.id] ?? '', a.id)">
                {{ copied === a.id ? t('room.copied') : t('room.copy') }}
              </button>
            </div>
          </div>
        </li>
      </ul>
      <div class="mt-5 border-t border-white/5 pt-5">
        <p class="mb-1 text-sm font-semibold">{{ t('guide.tokenTitle') }}</p>
        <p class="mb-3 text-xs text-stone-400">{{ t('guide.tokenHint') }}</p>
        <form class="grid gap-3 sm:grid-cols-[1fr_1fr_auto]" @submit.prevent="create">
          <input
            v-model="name"
            class="input"
            :placeholder="t('agents.name')"
            maxlength="60"
            required
          />
          <input v-model="client" class="input" :placeholder="t('agents.client')" maxlength="60" />
          <button class="btn-primary">+ {{ t('agents.create') }}</button>
        </form>
      </div>
    </section>
  </div>
</template>
