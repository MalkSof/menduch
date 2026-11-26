import { createClient } from 'redis';
import type { LiveMatch, LiveStore, Unsubscribe } from './store.js';

const makeClient = (url: string) => createClient({ url });
type RedisClient = ReturnType<typeof makeClient>;

const KEY = (matchId: string) => `menduch:match:${matchId}`;
/** Finished matches are kept briefly so late readers still get the final state. */
const TTL_SECONDS = 60 * 60 * 24;

// Atomic compare-and-set on the version field.
const CAS_SCRIPT = `
local current = redis.call('HGET', KEYS[1], 'version')
if (current == false and ARGV[1] == '0') or current == ARGV[1] then
  redis.call('HSET', KEYS[1], 'version', ARGV[2], 'data', ARGV[3])
  redis.call('EXPIRE', KEYS[1], ARGV[4])
  return 1
end
return 0
`;

export class RedisLiveStore implements LiveStore {
  private constructor(
    private readonly client: RedisClient,
    private readonly subscriber: RedisClient,
  ) {}

  static async connect(url: string): Promise<RedisLiveStore> {
    const client = makeClient(url);
    client.on('error', (err: unknown) => {
      console.error('[redis] client error', err);
    });
    await client.connect();
    const subscriber = client.duplicate();
    subscriber.on('error', (err: unknown) => {
      console.error('[redis] subscriber error', err);
    });
    await subscriber.connect();
    return new RedisLiveStore(client, subscriber);
  }

  async get(matchId: string): Promise<LiveMatch | null> {
    const data = await this.client.hGet(KEY(matchId), 'data');
    return data == null ? null : (JSON.parse(data) as LiveMatch);
  }

  async compareAndSet(next: LiveMatch, expectedVersion: number): Promise<boolean> {
    const result = await this.client.eval(CAS_SCRIPT, {
      keys: [KEY(next.matchId)],
      arguments: [
        String(expectedVersion),
        String(next.version),
        JSON.stringify(next),
        String(TTL_SECONDS),
      ],
    });
    return Number(result) === 1;
  }

  async delete(matchId: string): Promise<void> {
    await this.client.del(KEY(matchId));
  }

  async publish(channel: string, message: unknown): Promise<void> {
    await this.client.publish(channel, JSON.stringify(message));
  }

  async subscribe(channel: string, handler: (message: unknown) => void): Promise<Unsubscribe> {
    const listener = (raw: string) => {
      handler(JSON.parse(raw));
    };
    await this.subscriber.subscribe(channel, listener);
    return async () => {
      await this.subscriber.unsubscribe(channel, listener);
    };
  }

  async close(): Promise<void> {
    await Promise.allSettled([this.subscriber.quit(), this.client.quit()]);
  }
}
