import { CHANNELS, type LiveStore } from '../live/store.js';

/**
 * Resolve as soon as match `matchId` changes after `sinceSeq` (any update:
 * a move, a seat taking control…), or after `timeoutMs`. Uses the live
 * store's pub/sub, so it works across server instances with Redis.
 */
export async function waitForMatchChange(
  store: LiveStore,
  matchId: string,
  sinceSeq: number,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<'changed' | 'timeout'> {
  let resolveFn!: (value: 'changed' | 'timeout') => void;
  const result = new Promise<'changed' | 'timeout'>((resolve) => {
    resolveFn = resolve;
  });
  let settled = false;
  const finish = (value: 'changed' | 'timeout') => {
    if (settled) return;
    settled = true;
    resolveFn(value);
  };

  const timer = setTimeout(() => {
    finish('timeout');
  }, timeoutMs);
  const onAbort = () => {
    finish('timeout');
  };
  signal?.addEventListener('abort', onAbort, { once: true });

  const unsubscribe = await store.subscribe(CHANNELS.matchUpdates, (msg) => {
    if ((msg as { matchId?: string }).matchId === matchId) finish('changed');
  });
  try {
    // Close the race between reading the state and subscribing.
    const live = await store.get(matchId);
    if (live && live.seq !== sinceSeq) finish('changed');
    return await result;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
    await unsubscribe();
  }
}
