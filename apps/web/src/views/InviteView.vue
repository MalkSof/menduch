<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../lib/api';
import type { RoomDTO } from '../lib/types';

const props = defineProps<{ code: string }>();
const router = useRouter();
const error = ref('');

onMounted(async () => {
  try {
    const room = await api<RoomDTO>(`/api/invite/${props.code}`);
    await router.replace({ path: `/r/${room.id}`, query: { code: props.code } });
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err);
  }
});
</script>

<template>
  <p class="py-20 text-center text-stone-400">{{ error || '…' }}</p>
</template>
