import { io, type Socket } from 'socket.io-client';
import { allFromServer } from './from-server';

let socket: Socket | null = null;
const reconnectListeners = new Set<() => void>();

/** Shared Socket.IO connection (same origin; the Vite dev server proxies it). */
export function getSocket(): Socket {
  socket ??= io({ path: '/socket.io', withCredentials: true, transports: ['websocket'] });
  return socket;
}

/** The session cookie changed (login/logout): reconnect so the server re-reads it. */
export function reconnectSocket(): void {
  if (!socket) return;
  socket.disconnect();
  socket.connect();
  for (const fn of reconnectListeners) fn();
}

export function onReconnect(fn: () => void): () => void {
  reconnectListeners.add(fn);
  return () => reconnectListeners.delete(fn);
}

export type AckResponse<T> =
  { ok: true; data: T } | { ok: false; error: { code: string; message: string } };

export async function emitAck<T>(event: string, payload: unknown): Promise<T> {
  const res = (await getSocket().timeout(8000).emitWithAck(event, payload)) as AckResponse<T>;
  if (!res.ok) throw Object.assign(new Error(res.error.message), { code: res.error.code });
  return allFromServer(res.data);
}
