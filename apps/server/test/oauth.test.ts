import { createHash, randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import type { RunningServer } from '../src/server.js';
import { startTestServer, TestUser } from './helpers.js';

let server: RunningServer;
let ana: TestUser;

beforeAll(async () => {
  server = await startTestServer();
  ana = await TestUser.signUp(server, 'Ana');
});
afterAll(async () => {
  await server.close();
});

const b64url = (buf: Buffer) => buf.toString('base64url');
/** Metadata advertises the configured public URL; the test server listens elsewhere. */
const local = (u: string) => {
  const url = new URL(u);
  return new URL(`${url.pathname}${url.search}`, server.url).toString();
};

describe('OAuth 2.1 for MCP clients (DCR + PKCE + consent)', () => {
  it('an MCP client registers, gets user consent and calls tools as that user', async () => {
    const meta = (await (
      await fetch(`${server.url}/.well-known/oauth-authorization-server`)
    ).json()) as {
      authorization_endpoint: string;
      token_endpoint: string;
      registration_endpoint: string;
    };
    expect(meta.registration_endpoint).toBeTruthy();

    // 1. Dynamic client registration (public client, like Claude Code).
    const redirectUri = 'http://127.0.0.1:53682/callback';
    const reg = await fetch(local(meta.registration_endpoint), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        client_name: 'Claude',
        application_type: 'native',
        redirect_uris: [redirectUri],
        token_endpoint_auth_method: 'none',
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        scope: 'rooms:read rooms:write matches:play offline_access',
      }),
    });
    expect(reg.status).toBeLessThan(300);
    const { client_id: clientId } = (await reg.json()) as { client_id: string };

    // 2. Authorization request with PKCE, as the signed-in user.
    const verifier = b64url(randomBytes(32));
    const challenge = b64url(createHash('sha256').update(verifier).digest());
    const resource = `${server.env.BETTER_AUTH_URL}/mcp`;
    const authorize = new URL(local(meta.authorization_endpoint));
    authorize.search = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: 'rooms:read rooms:write matches:play offline_access',
      state: 'xyz',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      resource,
    }).toString();
    const auth = await fetch(authorize, { headers: { cookie: ana.cookie }, redirect: 'manual' });
    // Browsers get a 302; API-style requests get { redirect, url }.
    const location =
      auth.headers.get('location') ?? ((await auth.json()) as { url?: string }).url ?? '';
    const consentUrl = new URL(location, server.url);
    expect(consentUrl.pathname).toBe('/consent');
    expect(consentUrl.searchParams.get('client_id')).toBe(clientId);

    // 3. The user accepts on the consent page.
    const consent = await fetch(`${server.url}/api/auth/oauth2/consent`, {
      method: 'POST',
      headers: { cookie: ana.cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ accept: true, oauth_query: consentUrl.search.slice(1) }),
    });
    expect(consent.status).toBe(200);
    const { url: callback } = (await consent.json()) as { url: string };
    const cb = new URL(callback);
    expect(cb.searchParams.get('state')).toBe('xyz');
    const code = cb.searchParams.get('code');
    expect(code).toBeTruthy();

    // 4. Token exchange.
    const tokenRes = await fetch(local(meta.token_endpoint), {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: code ?? '',
        redirect_uri: redirectUri,
        client_id: clientId,
        code_verifier: verifier,
        resource,
      }),
    });
    expect(tokenRes.status).toBe(200);
    const tokens = (await tokenRes.json()) as { access_token: string; refresh_token?: string };
    expect(tokens.access_token.split('.')).toHaveLength(3); // JWT

    // 5. MCP with the OAuth access token: the agent is created as "Claude" for Ana.
    const client = new Client({ name: 'claude-code', version: '1.0.0' });
    await client.connect(
      new StreamableHTTPClientTransport(new URL(`${server.url}/mcp`), {
        requestInit: { headers: { Authorization: `Bearer ${tokens.access_token}` } },
      }),
    );
    const res = (await client.callTool({ name: 'create_room', arguments: { game: 'truco' } })) as {
      isError?: boolean;
      content: { text?: string }[];
    };
    expect(res.isError).toBeFalsy();
    const agents = await ana.get<{ name: string; clientName: string }[]>('/api/me/agents');
    expect(agents.body).toContainEqual(
      expect.objectContaining({ name: 'Claude', clientName: 'Claude' }),
    );
    await client.close();
  });
});
