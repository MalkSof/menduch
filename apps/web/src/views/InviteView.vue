<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../lib/api';
import type { RoomDTO } from '../lib/types';
import { useSession } from '../stores/session';

const props = defineProps<{ code: string }>();
const router = useRouter();
const session = useSession();
const error = ref('');

onMounted(async () => {
  try {
    // A friend's link has to work without an account: come in as a guest and take the free seat.
    await session.signInGuest();
    const room = await api<RoomDTO>(`/api/invite/${props.code}`);
    const seated = room.seats.some((s) => s.user?.id === session.user?.id);
    const free = room.seats.find((s) => !s.user);
    if (session.user?.isAnonymous && room.status === 'lobby' && !seated && free) {
      // If somebody else took it meanwhile, the table still opens.
      await api(`/api/rooms/${room.id}/join`, {
        body: { seat: free.index, inviteCode: props.code },
      }).catch(() => undefined);
    }
    await router.replace({ path: `/r/${room.id}`, query: { code: props.code } });
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err);
  }
});
</script>

<template>
  <p class="py-20 text-center text-stone-400">{{ error || '…' }}</p>
</template>
