import { and, eq, isNull, lt, or } from 'drizzle-orm';
import type { Auth } from '../auth.js';
import type { Ctx } from '../context.js';
import { agent, oauthClient } from '../db/schema/index.js';
import { AppError } from '../errors.js';

/** The agent behind an MCP request. */
export interface AgentIdentity {
  agentId: string;
  userId: string;
  name: string;
  scopes: string[];
  via: 'oauth' | 'token';
}

type AgentRow = typeof agent.$inferSelect;

export class AgentIdentityResolver {
  constructor(
    private readonly ctx: Ctx,
    private readonly auth: Auth,
  ) {}

  /** OAuth access token claims (verified by `requireMcpAuth`): one agent per user + client. */
  async fromOAuthClaims(claims: Record<string, unknown>): Promise<AgentIdentity> {
    const userId = typeof claims.sub === 'string' ? claims.sub : null;
    const clientId =
      typeof claims.azp === 'string'
        ? claims.azp
        : typeof claims.client_id === 'string'
          ? claims.client_id
          : null;
    if (!userId || !clientId)
      throw new AppError(401, 'invalid_token', 'Token has no user or client');
    const scopes = typeof claims.scope === 'string' ? claims.scope.split(' ').filter(Boolean) : [];

    let row = await this.findByClient(userId, clientId);
    if (!row) {
      const [client] = await this.ctx.db
        .select({ name: oauthClient.name, softwareId: oauthClient.softwareId })
        .from(oauthClient)
        .where(eq(oauthClient.clientId, clientId));
      const clientName = client?.name ?? client?.softwareId ?? 'MCP client';
      await this.ctx.db
        .insert(agent)
        .values({
          id: this.ctx.id(),
          userId,
          name: clientName,
          clientName,
          oauthClientId: clientId,
        })
        .onConflictDoNothing();
      row = await this.findByClient(userId, clientId);
    }
    if (!row) throw new AppError(500, 'agent_unavailable', 'Could not register the agent');
    return this.identity(row, scopes, 'oauth');
  }

  /** Personal access token (`mdc_…`) issued for one agent from the web. */
  async fromPersonalToken(key: string): Promise<AgentIdentity> {
    const result = await this.auth.api.verifyApiKey({ body: { key } });
    const meta = result.key?.metadata as { agentId?: unknown } | null | undefined;
    if (!result.valid || !result.key || typeof meta?.agentId !== 'string') {
      throw new AppError(401, 'invalid_token', 'Invalid or revoked token');
    }
    const [row] = await this.ctx.db
      .select()
      .from(agent)
      .where(and(eq(agent.id, meta.agentId), eq(agent.userId, result.key.referenceId)));
    if (!row) throw new AppError(401, 'invalid_token', 'Unknown agent');
    return this.identity(row, ['rooms:read', 'rooms:write', 'matches:play'], 'token');
  }

  private async findByClient(userId: string, clientId: string): Promise<AgentRow | undefined> {
    const [row] = await this.ctx.db
      .select()
      .from(agent)
      .where(and(eq(agent.userId, userId), eq(agent.oauthClientId, clientId)));
    return row;
  }

  private async identity(
    row: AgentRow,
    scopes: string[],
    via: AgentIdentity['via'],
  ): Promise<AgentIdentity> {
    if (row.status !== 'active') {
      throw new AppError(403, 'agent_revoked', 'This agent was revoked by its owner');
    }
    // Presence: "connected" in the waiting room. Throttled to one write every 15 s.
    const now = new Date(this.ctx.now());
    await this.ctx.db
      .update(agent)
      .set({ lastSeenAt: now })
      .where(
        and(
          eq(agent.id, row.id),
          or(isNull(agent.lastSeenAt), lt(agent.lastSeenAt, new Date(now.getTime() - 15_000))),
        ),
      );
    return { agentId: row.id, userId: row.userId, name: row.name, scopes, via };
  }
}
