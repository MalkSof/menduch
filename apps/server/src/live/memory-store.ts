import { EventEmitter } from 'node:events';
import type { LiveMatch, LiveStore, Unsubscribe } from './store.js';

/** Single-process live store for development and tests. */
export class MemoryLiveStore implements LiveStore {
  private readonly matches = new Map<string, string>();
  private readonly bus = new EventEmitter().setMaxListeners(0);

  get(matchId: string): Promise<LiveMatch | null> {
    const raw = this.matches.get(matchId);
    return Promise.resolve(raw === undefined ? null : (JSON.parse(raw) as LiveMatch));
  }

  compareAndSet(next: LiveMatch, expectedVersion: number): Promise<boolean> {
    const raw = this.matches.get(next.matchId);
    const current = raw === undefined ? 0 : (JSON.parse(raw) as LiveMatch).version;
    if (current !== expectedVersion) return Promise.resolve(false);
    // Serialize to mimic Redis: callers never share references with the store.
    this.matches.set(next.matchId, JSON.stringify(next));
    return Promise.resolve(true);
  }

  delete(matchId: string): Promise<void> {
    this.matches.delete(matchId);
    return Promise.resolve();
  }

  publish(channel: string, message: unknown): Promise<void> {
    const payload: unknown = JSON.parse(JSON.stringify(message));
    // Deliver asynchronously, like a real broker.
    queueMicrotask(() => this.bus.emit(channel, payload));
    return Promise.resolve();
  }

  subscribe(channel: string, handler: (message: unknown) => void): Promise<Unsubscribe> {
    this.bus.on(channel, handler);
    return Promise.resolve(() => {
      this.bus.off(channel, handler);
      return Promise.resolve();
    });
  }

  close(): Promise<void> {
    this.bus.removeAllListeners();
    return Promise.resolve();
  }
}
