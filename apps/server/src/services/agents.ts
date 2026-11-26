import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Ctx } from '../context.js';
import { agent, agentStat, rating, user } from '../db/schema/index.js';
import { notFound } from '../errors.js';

export const createAgentInput = z.object({
  name: z.string().trim().min(1).max(60),
  clientName: z.string().trim().max(60).optional(),
  model: z.string().trim().max(80).optional(),
});

export interface AgentDTO {
  id: string;
  name: string;
  clientName: string | null;
  model: string | null;
  status: 'active' | 'revoked';
  lastSeenAt: string | null;
  createdAt: string;
}

/**
 * Agents owned by a user. In phase 3 agents are created automatically when an
 * MCP client completes OAuth or when a personal token is issued.
 */
export class AgentService {
  constructor(private readonly ctx: Ctx) {}

  async list(userId: string): Promise<AgentDTO[]> {
    const rows = await this.ctx.db
      .select()
      .from(agent)
      .where(eq(agent.userId, userId))
      .orderBy(desc(agent.createdAt));
    return rows.map(toDTO);
  }

  async create(userId: string, raw: z.input<typeof createAgentInput>): Promise<AgentDTO> {
    const input = createAgentInput.parse(raw);
    const [row] = await this.ctx.db
      .insert(agent)
      .values({
        id: this.ctx.id(),
        userId,
        name: input.name,
        clientName: input.clientName ?? null,
        model: input.model ?? null,
      })
      .returning();
    if (!row) throw new Error('Insert failed');
    return toDTO(row);
  }

  async revoke(userId: string, agentId: string): Promise<AgentDTO> {
    const [row] = await this.ctx.db
      .update(agent)
      .set({ status: 'revoked' })
      .where(and(eq(agent.id, agentId), eq(agent.userId, userId)))
      .returning();
    if (!row) throw notFound('Agent');
    return toDTO(row);
  }
}

function toDTO(row: typeof agent.$inferSelect): AgentDTO {
  return {
    id: row.id,
    name: row.name,
    clientName: row.clientName,
    model: row.model,
    status: row.status,
    lastSeenAt: row.lastSeenAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export class RankingService {
  constructor(private readonly ctx: Ctx) {}

  async players(gameId: string, limit = 50) {
    return this.ctx.db
      .select({
        userId: rating.userId,
        name: user.name,
        rating: rating.rating,
        games: rating.games,
        wins: rating.wins,
        losses: rating.losses,
        draws: rating.draws,
      })
      .from(rating)
      .innerJoin(user, eq(rating.userId, user.id))
      .where(eq(rating.gameId, gameId))
      .orderBy(desc(rating.rating))
      .limit(limit);
  }

  /** Results by agent client/model, e.g. "Claude vs GPT at truco". */
  async agents(gameId: string) {
    const rows = await this.ctx.db.select().from(agentStat).where(eq(agentStat.gameId, gameId));
    return rows
      .map((r) => ({ ...r, winRate: r.games === 0 ? 0 : r.wins / r.games }))
      .toSorted((a, b) => b.winRate - a.winRate || b.games - a.games);
  }
}
