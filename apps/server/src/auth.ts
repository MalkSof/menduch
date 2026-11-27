import { apiKey } from '@better-auth/api-key';
import { cimd } from '@better-auth/cimd';
import { fetchClientMetadataResource } from '@better-auth/cimd/node';
import { mcp } from '@better-auth/mcp';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { anonymous, jwt } from 'better-auth/plugins';
import { eq } from 'drizzle-orm';
import type { Db } from './db/client.js';
import * as schema from './db/schema/index.js';
import { webOrigins, type Env } from './env.js';

/** OAuth scopes MCP clients can request. */
export const MCP_SCOPES = ['rooms:read', 'rooms:write', 'matches:play'] as const;
export type McpScope = (typeof MCP_SCOPES)[number];

/** Prefix of personal access tokens for headless runners. */
export const PERSONAL_TOKEN_PREFIX = 'mdc_';

/** Canonical MCP resource URL (RFC 8707 / RFC 9728). */
export function mcpResource(env: Env): string {
  return `${env.BETTER_AUTH_URL.replace(/\/$/, '')}/mcp`;
}

export function createAuth(db: Db, env: Env) {
  return betterAuth({
    appName: 'Menduch',
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    basePath: '/api/auth',
    database: drizzleAdapter(db, { provider: 'pg', schema }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
    },
    ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          socialProviders: {
            google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET },
          },
        }
      : {}),
    // Someone who registered by email can later use Google with that same address.
    account: { accountLinking: { enabled: true, trustedProviders: ['google'] } },
    trustedOrigins: webOrigins(env),
    telemetry: { enabled: false },
    // The JWT plugin's own /token route is not used: MCP clients get tokens from /oauth2/token.
    disabledPaths: ['/token'],
    plugins: [
      // "Jugar ahora": guests play without signing up; they can register later.
      anonymous({
        emailDomainName: 'guest.menduch.com',
        generateName: () => `Invitado ${Math.floor(1000 + Math.random() * 9000)}`,
        // A guest who signs up keeps their tables, seats and notes: the guest
        // user is deleted right after this, and rooms cascade with their owner.
        onLinkAccount: async ({ anonymousUser, newUser }) => {
          const from = anonymousUser.user.id;
          const to = newUser.user.id;
          if (from === to) return;
          await db.update(schema.room).set({ ownerId: to }).where(eq(schema.room.ownerId, from));
          await db
            .update(schema.seat)
            .set({ ownerUserId: to })
            .where(eq(schema.seat.ownerUserId, from));
          await db
            .update(schema.coachNote)
            .set({ userId: to })
            .where(eq(schema.coachNote.userId, from));
          await db
            .update(schema.chatMessage)
            .set({ userId: to })
            .where(eq(schema.chatMessage.userId, from));
          await db.update(schema.agent).set({ userId: to }).where(eq(schema.agent.userId, from));
        },
      }),
      // Signing keys and /jwks for the access tokens issued to MCP clients.
      jwt({ disableSettingJwtHeader: true }),
      mcp({
        loginPage: '/login',
        consentPage: '/consent',
        resource: mcpResource(env),
        scopes: ['openid', 'profile', 'offline_access', ...MCP_SCOPES],
        // Most MCP clients still register dynamically; CIMD covers the 2026 flow.
        allowDynamicClientRegistration: env.MCP_ALLOW_DCR,
        allowUnauthenticatedClientRegistration: env.MCP_ALLOW_DCR,
      }),
      cimd({ fetchClientMetadataResource, metadataProfile: 'mcp-2026-07-28' }),
      apiKey({
        enableMetadata: true,
        defaultPrefix: PERSONAL_TOKEN_PREFIX,
        // Agents are rate limited per tool call in the MCP layer instead.
        rateLimit: { enabled: false },
      }),
    ],
    advanced: {
      // In tests requests come without an Origin header.
      disableCSRFCheck: env.NODE_ENV === 'test',
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
export type AuthSession = NonNullable<Awaited<ReturnType<Auth['api']['getSession']>>>;
export type AuthUser = AuthSession['user'];
