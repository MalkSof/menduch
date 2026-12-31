import { computed, onBeforeUnmount, ref, watch, type Ref } from 'vue';
import { api } from './api';
import { allFromServer } from './from-server';
import { emitAck, getSocket } from './socket';
import type { ChatMessageDTO, CoachNotesView, MatchSnapshot, RoomDTO, SignalDTO } from './types';
import { useSession } from '../stores/session';

interface WatchResult {
  room: RoomDTO;
  match: MatchSnapshot | null;
  chat: ChatMessageDTO[];
  signals: SignalDTO[];
  coach: CoachNotesView | null;
}

/** Live state of a room over Socket.IO: room, match snapshot for my seat, chat, signals, coach. */
export function useRoom(roomId: Ref<string>, inviteCode: Ref<string | undefined>) {
  const session = useSession();
  const room = ref<RoomDTO | null>(null);
  const match = ref<MatchSnapshot | null>(null);
  const chat = ref<ChatMessageDTO[]>([]);
  const signals = ref<SignalDTO[]>([]);
  const coach = ref<CoachNotesView | null>(null);
  const error = ref('');
  const watchedSeat = ref<number | null>(null);
  /** Server notices (agent turn timeouts), newest last; auto-dismissed. */
  const notices = ref<
    { id: number; kind: string; seat: number; move?: string; secondsLeft?: number }[]
  >([]);
  let noticeId = 0;

  /** The seat I play (or coach) in this room. Bot seats I added don't count. */
  const mySeat = computed<number | null>(() => {
    const me = session.user?.id;
    if (!me || !room.value) return null;
    return (
      room.value.seats.find((s) => s.user?.id === me && s.mode !== 'fallback_bot')?.index ?? null
    );
  });
  const mySeatInfo = computed(() =>
    mySeat.value === null ? null : (room.value?.seats[mySeat.value] ?? null),
  );
  const isOwner = computed(() => room.value?.owner.id === session.user?.id);

  async function rewatch() {
    error.value = '';
    try {
      // Learn the room first (and my seat) so the server sends my seat's view.
      if (!room.value || room.value.id !== roomId.value) {
        room.value = inviteCode.value
          ? await api<RoomDTO>(`/api/invite/${inviteCode.value}`)
          : await api<RoomDTO>(`/api/rooms/${roomId.value}`);
      }
      const seat = mySeat.value;
      const res = await emitAck<WatchResult>('room:watch', {
        roomId: roomId.value,
        seat,
        ...(inviteCode.value ? { inviteCode: inviteCode.value } : {}),
      });
      watchedSeat.value = seat;
      room.value = res.room;
      match.value = res.match;
      chat.value = res.chat;
      signals.value = res.signals;
      coach.value = res.coach;
    } catch (err) {
      error.value = err instanceof Error ? err.message : String(err);
    }
  }

  const socket = getSocket();
  const onRoom = (dto: RoomDTO | null) => {
    if (!dto || dto.id !== roomId.value) return;
    room.value = allFromServer(dto);
    if (mySeat.value !== watchedSeat.value) void rewatch();
  };
  const onSnapshot = (snap: MatchSnapshot) => {
    if (snap.roomId !== roomId.value) return;
    if (match.value && match.value.matchId === snap.matchId && snap.seq < match.value.seq) return;
    match.value = allFromServer(snap);
  };
  const onChat = (m: ChatMessageDTO) => {
    chat.value = [...chat.value.slice(-99), allFromServer(m)];
  };
  const onSignal = (s: SignalDTO) => {
    signals.value = [...signals.value.slice(-49), s];
  };
  const onCoach = (c: CoachNotesView) => {
    coach.value = c;
  };
  const onNotice = (n: { kind: string; seat: number; move?: string; secondsLeft?: number }) => {
    const id = ++noticeId;
    notices.value = [...notices.value, { id, ...n }];
    setTimeout(() => {
      notices.value = notices.value.filter((x) => x.id !== id);
    }, 7000);
  };
  const onConnect = () => {
    void rewatch();
  };

  socket.on('room:update', onRoom);
  socket.on('match:snapshot', onSnapshot);
  socket.on('chat:message', onChat);
  socket.on('signal', onSignal);
  socket.on('coach:update', onCoach);
  socket.on('notice', onNotice);
  socket.on('connect', onConnect);

  watch(
    [roomId, () => session.user?.id],
    () => {
      room.value = null;
      match.value = null;
      void rewatch();
    },
    { immediate: true },
  );

  onBeforeUnmount(() => {
    socket.off('room:update', onRoom);
    socket.off('match:snapshot', onSnapshot);
    socket.off('chat:message', onChat);
    socket.off('signal', onSignal);
    socket.off('coach:update', onCoach);
    socket.off('notice', onNotice);
    socket.off('connect', onConnect);
    void emitAck('room:unwatch', {}).catch(() => undefined);
  });

  async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    error.value = '';
    try {
      return await fn();
    } catch (err) {
      error.value = err instanceof Error ? err.message : String(err);
      return undefined;
    }
  }

  const base = () => `/api/rooms/${roomId.value}`;
  const actions = {
    sit: (seat: number, mode: 'human' | 'agent' = 'human', agentId?: string) =>
      run(() =>
        api<RoomDTO>(`${base()}/join`, {
          body: {
            seat,
            mode,
            ...(agentId ? { agentId } : {}),
            ...(inviteCode.value ? { inviteCode: inviteCode.value } : {}),
          },
        }),
      ),
    addBot: (seat: number) => run(() => api<RoomDTO>(`${base()}/bot`, { body: { seat } })),
    leave: (seat: number) => run(() => api<RoomDTO>(`${base()}/leave`, { body: { seat } })),
    start: () => run(() => api<MatchSnapshot>(`${base()}/start`, { method: 'POST', body: {} })),
    setMode: (seat: number, mode: 'human' | 'agent' | 'house_ai') =>
      run(() => api<RoomDTO>(`${base()}/seats/${seat}/mode`, { body: { mode } })),
    /** A button order from the DT to the house AI. */
    order: (order: string, text: string) =>
      mySeat.value === null
        ? Promise.resolve(undefined)
        : run(() =>
            api(`${base()}/coach-notes`, {
              body: { seat: mySeat.value, kind: 'live', order, text },
            }),
          ),
    setPersonality: (seat: number, personality: string) =>
      run(() => api<RoomDTO>(`${base()}/seats/${seat}/personality`, { body: { personality } })),
    say: (text: string) =>
      run(() =>
        emitAck('chat:send', {
          roomId: roomId.value,
          text,
          ...(mySeat.value === null ? {} : { seat: mySeat.value }),
        }),
      ),
    coachNote: (kind: 'pregame' | 'live', text: string) =>
      mySeat.value === null
        ? Promise.resolve(undefined)
        : run(() => api(`${base()}/coach-notes`, { body: { seat: mySeat.value, kind, text } })),
    signal: (text: string) =>
      match.value && mySeat.value !== null
        ? run(() =>
            emitAck('signal:send', {
              matchId: match.value?.matchId,
              seat: mySeat.value,
              signal: text,
            }),
          )
        : Promise.resolve(undefined),
    play: (move: string) =>
      match.value && mySeat.value !== null
        ? run(() =>
            emitAck('match:move', { matchId: match.value?.matchId, seat: mySeat.value, move }),
          )
        : Promise.resolve(undefined),
  };

  return {
    room,
    match,
    chat,
    signals,
    coach,
    notices,
    error,
    mySeat,
    mySeatInfo,
    isOwner,
    actions,
    rewatch,
  };
}

export type RoomChannel = ReturnType<typeof useRoom>;
