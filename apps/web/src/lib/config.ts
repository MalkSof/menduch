import { reactive } from 'vue';
import { api } from './api';

/** Deployment settings the web needs (see GET /api/config). */
export const appConfig = reactive({
  /** "Continue with Google" is available. */
  google: false,
  /** How long the house AI waits before a move, so its DT can give an order. */
  houseThinkMs: 6000,
});

export async function loadConfig(): Promise<void> {
  try {
    Object.assign(appConfig, await api<typeof appConfig>('/api/config'));
  } catch {
    // Defaults are fine: the page works without it.
  }
}
