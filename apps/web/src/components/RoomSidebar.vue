<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { inApp } from '../lib/in-app';
import type { RoomChannel } from '../lib/use-room';
import { useSession } from '../stores/session';

const props = defineProps<{ channel: RoomChannel }>();
const { t } = useI18n();

const c = props.channel;
const room = c.room;
const match = c.match;
const mySeatInfo = c.mySeatInfo;
const coach = c.coach;
const session = useSession();
/**
 * On open tables, guests (many are children) neither read what strangers write nor write to them.
 * In the Android app nobody does, at any table.
 */
const strangers = computed(
  () => inApp || (Boolean(session.user?.isAnonymous) && room.value?.visibility !== 'private'),
);
const chat = computed(() =>
  strangers.value ? c.chat.value.filter((m) => m.author.kind !== 'user') : c.chat.value,
);
const signals = c.signals;

const chatText = ref('');
const pregameText = ref('');
const liveText = ref('');
const signalText = ref('');
const chatBox = ref<HTMLElement | null>(null);

/** The controls for directing an AI only make sense when one can play this seat. */
const coached = computed(() => Boolean(mySeatInfo.value?.agent ?? mySeatInfo.value?.playbook));
const playing = computed(() => room.value?.status === 'playing');
const isTeamGame = computed(() => (room.value?.seatCount ?? 0) >= 4);

watch(
  () => chat.value.length,
  async () => {
    await nextTick();
    chatBox.value?.scrollTo({ top: chatBox.value.scrollHeight });
  },
);

async function sendChat() {
  const text = chatText.value.trim();
  if (!text) return;
  chatText.value = '';
  await c.actions.say(text);
}
async function sendPregame() {
  const text = pregameText.value.trim();
  if (!text) return;
  await c.actions.coachNote('pregame', text);
  pregameText.value = '';
}
async function sendLive() {
  const text = liveText.value.trim();
  if (!text) return;
  await c.actions.coachNote('live', text);
  liveText.value = '';
}
async function sendSignal() {
  const text = signalText.value.trim();
  if (!text) return;
  await c.actions.signal(text);
  signalText.value = '';
}
</script>

<template>
  <aside class="flex flex-col gap-4">
    <!-- Seat control -->
    <section v-if="mySeatInfo && coached && match && playing" class="panel p-4">
      <h3 class="label">{{ t('panel.control') }}</h3>
      <template v-if="mySeatInfo.agent">
        <p class="mb-3 text-sm">
          {{
            mySeatInfo.mode === 'agent'
              ? `🤖 ${t('panel.agentPlaying')} (${mySeatInfo.agent.name})`
              : `🙋 ${t('panel.youPlaying')}`
          }}
        </p>
        <button
          class="w-full"
          :class="mySeatInfo.mode === 'agent' ? 'btn-primary' : 'btn-ghost'"
          @click="
            c.actions.setMode(mySeatInfo.index, mySeatInfo.mode === 'agent' ? 'human' : 'agent')
          "
        >
          {{ mySeatInfo.mode === 'agent' ? t('panel.takeControl') : t('panel.giveBack') }}
        </button>
      </template>
      <template v-else-if="mySeatInfo.playbook">
        <p class="mb-3 text-sm">
          {{
            mySeatInfo.mode === 'house_ai'
              ? `🤖 ${t('dt.housePlaying')}`
              : `🙋 ${t('panel.youPlaying')}`
          }}
        </p>
        <button
          class="w-full"
          :class="mySeatInfo.mode === 'house_ai' ? 'btn-ghost' : 'btn-primary'"
          @click="
            c.actions.setMode(
              mySeatInfo.index,
              mySeatInfo.mode === 'house_ai' ? 'human' : 'house_ai',
            )
          "
        >
          {{ mySeatInfo.mode === 'house_ai' ? t('dt.takeControl') : t('dt.giveBack') }}
        </button>
        <RouterLink
          to="/agents"
          class="mt-3 block text-xs leading-snug text-sky-300 underline-offset-2 hover:underline"
        >
          {{ t('dt.ownCta') }} →
        </RouterLink>
      </template>
    </section>

    <!-- Coach panel -->
    <section v-if="mySeatInfo && coached && room?.status !== 'finished'" class="panel p-4">
      <h3 class="label">🧑‍🏫 {{ t('panel.coach') }}</h3>
      <ul v-if="coach?.pregame.length" class="mb-2 space-y-1 text-sm text-stone-300">
        <li v-for="n in coach.pregame" :key="n.id" class="rounded bg-white/5 px-2 py-1">
          📋 {{ n.text }}
        </li>
      </ul>
      <form v-if="!playing" class="space-y-2" @submit.prevent="sendPregame">
        <textarea
          v-model="pregameText"
          class="input min-h-20"
          :placeholder="t('panel.pregamePlaceholder')"
          maxlength="1000"
        />
        <button class="btn-ghost w-full !py-1.5">{{ t('panel.save') }}</button>
      </form>
      <template v-else>
        <ul v-if="coach?.live.length" class="mb-2 space-y-1 text-sm">
          <li
            v-for="n in coach.live"
            :key="n.id"
            class="rounded bg-amber-400/10 px-2 py-1 text-amber-100"
          >
            📣 {{ n.text }} <span v-if="n.done">✓</span>
          </li>
        </ul>
        <p v-if="mySeatInfo.mode === 'house_ai'" class="text-xs leading-snug text-stone-400">
          {{ t('dt.houseCoachHint') }}
        </p>
        <form v-else class="space-y-2" @submit.prevent="sendLive">
          <input
            v-model="liveText"
            class="input"
            :placeholder="t('panel.livePlaceholder')"
            maxlength="300"
            :disabled="coach?.remainingLive === 0"
          />
          <p class="text-xs text-stone-400">
            {{
              coach?.remainingLive
                ? t('panel.remaining', { n: coach.remainingLive })
                : t('panel.noneLeft')
            }}
          </p>
        </form>
      </template>
    </section>

    <!-- Team signals -->
    <section v-if="mySeatInfo && playing && isTeamGame && !inApp" class="panel p-4">
      <h3 class="label">🤫 {{ t('panel.signals') }}</h3>
      <ul class="mb-2 max-h-32 space-y-1 overflow-y-auto text-sm">
        <li v-for="s in signals" :key="s.id" class="text-stone-300">
          <span class="text-stone-500">#{{ s.seat + 1 }}:</span> {{ s.signal }}
        </li>
      </ul>
      <form class="flex gap-2" @submit.prevent="sendSignal">
        <input
          v-model="signalText"
          class="input"
          :placeholder="t('panel.signalPlaceholder')"
          maxlength="200"
        />
      </form>
    </section>

    <!-- Chat -->
    <section class="panel flex min-h-64 flex-1 flex-col p-4">
      <h3 class="label">💬 {{ t('panel.chat') }}</h3>
      <div ref="chatBox" class="mb-2 max-h-72 flex-1 space-y-1.5 overflow-y-auto text-sm">
        <p v-for="m in chat" :key="m.id" :class="m.kind === 'verso' ? 'verso' : ''">
          <span
            class="font-semibold"
            :class="m.author.kind === 'user' ? 'text-amber-200' : 'text-sky-300'"
          >
            {{ m.author.kind === 'user' ? '' : '🤖 ' }}{{ m.author.name }}:
          </span>
          <template v-if="m.kind === 'verso'">“{{ m.text }}”</template>
          <template v-else>{{ m.text }}</template>
        </p>
      </div>
      <form v-if="!strangers" class="flex gap-2" @submit.prevent="sendChat">
        <input
          v-model="chatText"
          class="input"
          :placeholder="t('panel.chatPlaceholder')"
          maxlength="500"
        />
        <button class="btn-ghost !px-3">{{ t('panel.send') }}</button>
      </form>
    </section>
  </aside>
</template>

<style scoped>
.verso {
  font-style: italic;
  color: #fde68a;
}
</style>
