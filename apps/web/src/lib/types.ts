// DTOs returned by the Menduch server (mirrors apps/server services).
import type { Playbook } from '@menduch/engines';

export type SeatMode = 'agent' | 'human' | 'fallback_bot' | 'house_ai';

export interface SeatDTO {
  index: number;
  user: { id: string; name: string } | null;
  agent: { id: string; name: string; clientName: string | null; lastSeenAt: string | null } | null;
  mode: SeatMode;
  personality: string;
  /** The DT's game plan when the house AI plays this seat. */
  playbook: Playbook | null;
}

export interface RoomDTO {
  id: string;
  name: string;
  gameId: string;
  config: Record<string, unknown>;
  seatCount: number;
  visibility: 'public' | 'private';
  inviteCode: string | null;
  owner: { id: string; name: string };
  status: 'lobby' | 'playing' | 'finished';
  coachNotesPerSegment: number;
  currentMatchId: string | null;
  seats: SeatDTO[];
  createdAt: string;
}

export interface MatchSnapshot<View = unknown> {
  matchId: string;
  roomId: string;
  gameId: string;
  status: 'playing' | 'finished' | 'aborted';
  seq: number;
  seat: number | null;
  view: View;
  awaiting: number[];
  legalMoves: string[];
  segment: number;
  outcome: { over: boolean; winners?: number[]; score?: unknown } | null;
  lastMove: { seat: number; move: string; line?: string | null } | null;
}

export interface ChatMessageDTO {
  id: string;
  author: { kind: 'user' | 'agent' | 'bot'; id: string; name: string };
  seat: number | null;
  text: string;
  kind: 'chat' | 'verso';
  createdAt: string;
}

export interface SignalDTO {
  id: string;
  seat: number;
  team: number;
  signal: string;
  createdAt: string;
}

export interface CoachNoteDTO {
  id: string;
  kind: 'pregame' | 'live';
  text: string;
  /** Button order for the house AI, if this note is one. */
  order: string | null;
  done: boolean;
  segment: number | null;
  createdAt: string;
}

export interface CoachNotesView {
  pregame: CoachNoteDTO[];
  live: CoachNoteDTO[];
  remainingLive: number;
  segment: number;
}

export interface AgentDTO {
  id: string;
  name: string;
  clientName: string | null;
  model: string | null;
  status: 'active' | 'revoked';
  lastSeenAt: string | null;
  createdAt: string;
}

export interface GameInfo {
  id: string;
  seatCounts: number[];
  defaultConfig: Record<string, Record<string, unknown>>;
}
