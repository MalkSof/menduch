import { customAlphabet, nanoid } from 'nanoid';
import { createDefaultRegistry, type EngineRegistry } from '@menduch/engines';
import type { Db } from './db/client.js';
import type { LiveStore } from './live/store.js';
import { KeyedLock } from './live/lock.js';

/** Shared dependencies for services. Tests swap the clock and stores. */
export interface Ctx {
  db: Db;
  store: LiveStore;
  registry: EngineRegistry;
  lock: KeyedLock;
  now: () => number;
  id: () => string;
  shortId: () => string;
}

const short = customAlphabet('23456789abcdefghjkmnpqrstuvwxyz', 10);

export function createCtx(db: Db, store: LiveStore, overrides: Partial<Ctx> = {}): Ctx {
  return {
    db,
    store,
    registry: createDefaultRegistry(),
    lock: new KeyedLock(),
    now: () => Date.now(),
    id: () => nanoid(16),
    shortId: () => short(),
    ...overrides,
  };
}

/** Who performs an action. */
export type Actor =
  | { kind: 'user'; userId: string }
  | { kind: 'agent'; agentId: string; userId: string }
  | { kind: 'system' };
