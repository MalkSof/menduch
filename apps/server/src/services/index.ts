import type { Ctx } from '../context.js';
import { AgentService, RankingService } from './agents.js';
import { CoachService } from './coach.js';
import { MatchService } from './matches.js';
import { RoomService } from './rooms.js';
import { TableTalkService } from './table-talk.js';

export interface Services {
  rooms: RoomService;
  matches: MatchService;
  coach: CoachService;
  talk: TableTalkService;
  agents: AgentService;
  rankings: RankingService;
}

export function createServices(ctx: Ctx): Services {
  const rooms = new RoomService(ctx);
  const matches = new MatchService(ctx);
  return {
    rooms,
    matches,
    coach: new CoachService(ctx, rooms, matches),
    talk: new TableTalkService(ctx, rooms, matches),
    agents: new AgentService(ctx),
    rankings: new RankingService(ctx),
  };
}
