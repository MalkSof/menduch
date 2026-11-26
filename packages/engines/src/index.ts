import { chessEngine } from './chess/engine.js';
import { EngineRegistry } from './core/registry.js';
import { trucoEngine } from './truco/engine.js';

export * from './core/engine.js';
export * from './core/rng.js';
export * from './core/registry.js';
export * from './core/replay.js';
export * from './bots.js';
export * as truco from './truco/index.js';
export * as chess from './chess/index.js';
export { trucoEngine } from './truco/engine.js';
export { chessEngine } from './chess/engine.js';

/** Registry with every built-in game. */
export function createDefaultRegistry(): EngineRegistry {
  return new EngineRegistry().register(trucoEngine).register(chessEngine);
}
