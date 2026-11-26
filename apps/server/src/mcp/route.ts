import { requireMcpAuth } from '@better-auth/mcp';
import {
  oauthProviderAuthServerMetadata,
  oauthProviderOpenIdConfigMetadata,
} from '@better-auth/oauth-provider';
import { createMcpHandler } from '@modelcontextprotocol/server';
import type { Env as HonoEnv, Hono } from 'hono';
import { mcpResource, PERSONAL_TOKEN_PREFIX, type Auth } from '../auth.js';
import type { Ctx } from '../context.js';
import { webOrigins, type Env } from '../env.js';
import { AppError } from '../errors.js';
import type { Services } from '../services/index.js';
import { AgentIdentityResolver, type AgentIdentity } from './identity.js';
import { RateLimiter } from './rate-limit.js';
import { createMenduchMcpServer } from './tools.js';

function bearerOf(request: Request): string | null {
  const header = request.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match?.[1]?.trim() ?? null;
}

function errorResponse(err: AppError): Response {
  return new Response(JSON.stringify({ error: { code: err.code, message: err.message } }), {
    status: err.status,
    headers: { 'content-type': 'application/json' },
  });
}

/**
 * Mount the MCP endpoint (`/mcp`, Streamable HTTP) and the OAuth discovery
 * documents MCP clients use to connect on their own.
 */
export function mountMcp<E extends HonoEnv>(
  app: Hono<E>,
  deps: { ctx: Ctx; auth: Auth; services: Services; env: Env },
) {
  const { auth, ctx, services, env } = deps;
  const resolver = new AgentIdentityResolver(ctx, auth);
  const toolDeps = {
    ctx,
    services,
    limiter: new RateLimiter(env.MCP_RATE_LIMIT_PER_MIN, ctx.now),
    webUrl: webOrigins(env)[0] ?? env.BETTER_AUTH_URL,
  };

  // One fresh MCP server per request, bound to the calling agent.
  const handler = createMcpHandler((reqCtx) => {
    const identity = reqCtx.authInfo?.extra?.identity as AgentIdentity | undefined;
    if (!identity) throw new AppError(401, 'unauthorized', 'Missing agent identity');
    return createMenduchMcpServer(toolDeps, identity);
  });

  const serve = (request: Request, identity: AgentIdentity, token: string) =>
    handler.fetch(request, {
      authInfo: { token, clientId: identity.agentId, scopes: identity.scopes, extra: { identity } },
    });

  const resource = mcpResource(env);
  const viaOAuth = requireMcpAuth(
    auth,
    async (request, claims) => {
      try {
        const identity = await resolver.fromOAuthClaims(claims);
        return await serve(request, identity, bearerOf(request) ?? '');
      } catch (err) {
        if (err instanceof AppError) return errorResponse(err);
        throw err;
      }
    },
    { resource },
  );

  app.all('/mcp', async (c) => {
    const request = c.req.raw;
    const token = bearerOf(request);
    if (token?.startsWith(PERSONAL_TOKEN_PREFIX)) {
      try {
        return await serve(request, await resolver.fromPersonalToken(token), token);
      } catch (err) {
        if (err instanceof AppError) return errorResponse(err);
        throw err;
      }
    }
    return viaOAuth(request);
  });

  // ---- discovery (RFC 9728 / RFC 8414 / OIDC) ----
  // The MCP plugin serves RFC 9728 metadata at the well-known root itself.
  const protectedResource = (request: Request) => auth.handler(request);
  const authServer = oauthProviderAuthServerMetadata(auth);
  const openId = oauthProviderOpenIdConfigMetadata(auth);

  app.get('/.well-known/oauth-protected-resource', (c) => protectedResource(c.req.raw));
  app.get('/.well-known/oauth-protected-resource/*', (c) => protectedResource(c.req.raw));
  app.get('/.well-known/oauth-authorization-server', (c) => authServer(c.req.raw));
  app.get('/.well-known/oauth-authorization-server/*', (c) => authServer(c.req.raw));
  app.get('/.well-known/openid-configuration', (c) => openId(c.req.raw));
  app.get('/.well-known/openid-configuration/*', (c) => openId(c.req.raw));
}
