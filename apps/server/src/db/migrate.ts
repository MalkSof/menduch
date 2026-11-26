import { loadEnv } from '../env.js';
import { connectPglite, connectPostgres } from './client.js';

const env = loadEnv();
const database = env.DATABASE_URL
  ? await connectPostgres(env.DATABASE_URL)
  : await connectPglite(env.PGLITE_DIR);
await database.migrate();
await database.close();
console.log(`Migrations applied (${database.driver}).`);
