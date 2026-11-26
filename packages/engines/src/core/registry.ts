import type { AnyGameEngine } from './engine.js';

/**
 * Registry of available game engines. The server looks engines up by id, so
 * adding a community game is: implement `GameEngine`, then `register` it.
 */
export class EngineRegistry {
  private readonly engines = new Map<string, AnyGameEngine>();

  register(engine: AnyGameEngine): this {
    if (this.engines.has(engine.id)) {
      throw new Error(`Engine "${engine.id}" is already registered`);
    }
    this.engines.set(engine.id, engine);
    return this;
  }

  get(id: string): AnyGameEngine {
    const engine = this.engines.get(id);
    if (!engine) throw new Error(`Unknown game "${id}"`);
    return engine;
  }

  has(id: string): boolean {
    return this.engines.has(id);
  }

  ids(): string[] {
    return [...this.engines.keys()];
  }
}
