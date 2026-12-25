import type { Ctx } from '../context.js';
import type { Env } from '../env.js';
import { staticPageDirs } from '../http/web-shell.js';
import { AgentService, RankingService } from './agents.js';
import { CoachService } from './coach.js';
import { MatchService } from './matches.js';
import { RaceScoreService } from './race-scores.js';
import { RoomService } from './rooms.js';
import { StatsService } from './stats.js';
import { TableTalkService } from './table-talk.js';

export interface Services {
  rooms: RoomService;
  matches: MatchService;
  coach: CoachService;
  talk: TableTalkService;
  agents: AgentService;
  rankings: RankingService;
  stats: StatsService;
  raceScores: RaceScoreService;
}

export function createServices(ctx: Ctx, env: Env): Services {
  const rooms = new RoomService(ctx);
  const matches = new MatchService(ctx);
  return {
    rooms,
    matches,
    coach: new CoachService(ctx, rooms, matches),
    talk: new TableTalkService(ctx, rooms, matches),
    agents: new AgentService(ctx),
    rankings: new RankingService(ctx),
    raceScores: new RaceScoreService(ctx),
    stats: new StatsService(ctx, {
      secret: env.BETTER_AUTH_SECRET,
      siteHost: new URL(env.BETTER_AUTH_URL).hostname,
      guides: env.WEB_DIST ? staticPageDirs(env.WEB_DIST) : new Set(),
    }),
  };
}
