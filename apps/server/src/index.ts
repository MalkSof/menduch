import { loadEnv } from './env.js';
import { createMenduch, listen } from './server.js';

const env = loadEnv();
const menduch = await createMenduch(env);
const server = await listen(menduch);

console.log(
  `Menduch server listening on ${server.url} ` +
    `(db: ${menduch.database.driver}, live store: ${env.REDIS_URL ? 'redis' : 'memory'})`,
);

let closing = false;
async function shutdown(signal: string) {
  if (closing) return;
  closing = true;
  console.log(`${signal} received, shutting down...`);
  await server.close();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
