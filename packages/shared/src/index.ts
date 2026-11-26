/**
 * Shared protocol between the server, the web app and MCP clients.
 * Phase 1 only exposes the game ids; rooms, events and DTOs land in phase 2.
 */
import { z } from 'zod';

export const GAME_IDS = ['truco', 'chess'] as const;
export type GameId = (typeof GAME_IDS)[number];
export const gameIdSchema = z.enum(GAME_IDS);

export type { ApplyContext, GameEngine, GameOutcome, Locale, LoggedMove } from '@menduch/engines';
