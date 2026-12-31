# Cheap production on AWS: Lightsail + CloudFront + WAF

About **US$13/month** to start: one Lightsail instance runs Menduch and Postgres; CloudFront (flat-rate
**Free** plan) gives HTTPS, WebSockets, AWS WAF and DDoS protection; Route 53 hosts `menduch.com`.

```
players / AI agents ──► https://menduch.com ──► CloudFront + WAF ──(X-Origin-Secret)──► Lightsail :80
                                                                                          menduch + postgres
```

The server rejects any request without the `X-Origin-Secret` header (`ORIGIN_SECRET`), so nobody can
skip the WAF by hitting the instance IP. `/api/health` stays open for checks.

## 0. Separate account and budget

Create a dedicated AWS account for Menduch (AWS Organizations → _Add an AWS account_) so its costs and
permissions don't mix with other projects. In that account: Billing → **Budgets** → monthly budget of
e.g. US$20 with an email alert at 80%.

Flat-rate CloudFront plans need a paid account plan (not the "Free" account plan).

## 1. Domain (Route 53)

Route 53 → _Register domain_ → `menduch.com`. This also creates the hosted zone.

## 2. Image

After a push to `main` passes CI, `.github/workflows/image.yml` publishes
`ghcr.io/malksof/menduch:sha-<full commit>` and `:latest`.
In GitHub → the package → _Package settings_, set visibility to **Public** (or run
`docker login ghcr.io` on the instance with a read-only token).

## 3. Lightsail instance

1. Lightsail → _Create instance_ → Linux, **Ubuntu 24.04**, region `us-east-1`, plan **2 GB**
   (US$12/month; 1 GB works with the swap the script creates, but is tight).
2. _Networking_ → create and attach a **static IP**.
3. Firewall: keep **SSH (22)** and **HTTP (80)**; remove HTTPS (443) — TLS ends at CloudFront.
4. Route 53 → record `origin.menduch.com` → **A** → the static IP.
5. Connect with SSH (browser button) and run:

   ```bash
   curl -fsSL https://raw.githubusercontent.com/MalkSof/menduch/main/deploy/aws-lightsail/setup.sh \
     | sudo PUBLIC_URL=https://menduch.com bash
   ```

   Copy the `X-Origin-Secret` it prints.

6. Snapshots → enable **automatic daily snapshots**. The compose file also keeps 7 nightly
   `pg_dump`s in `/opt/menduch/backups`.

## 4. Certificate

ACM in **us-east-1** → request a public certificate for `menduch.com` and `www.menduch.com` →
_Create records in Route 53_ (DNS validation).

## 5. CloudFront (flat-rate Free plan)

Create a distribution and choose the **Free** pricing plan.

- **Origin**: `origin.menduch.com`, protocol **HTTP only**, port 80.
  - _Add custom header_: `X-Origin-Secret` = the value from step 3.
- **Default behavior**:
  - Viewer protocol: _Redirect HTTP to HTTPS_; allowed methods: **GET, HEAD, OPTIONS, PUT, POST,
    PATCH, DELETE**.
  - Cache policy **CachingDisabled**; origin request policy **AllViewer** (cookies, `Authorization`,
    query strings and the WebSocket headers reach the server).
- **Extra behavior** `/assets/*`: cache policy **CachingOptimized** (content-hashed files).
- Alternate domain names: `menduch.com`, `www.menduch.com`; certificate from step 4.
- Route 53 → `menduch.com` and `www.menduch.com` → **A (alias)** → the distribution.

WebSockets (Socket.IO) work through CloudFront with no extra setting.

## 6. WAF (Free plan)

The Free plan does not include path-based rules (string match needs Pro), so instead of excluding
`/mcp` and the OAuth routes by path, the rules that would break agents are set to **Count**:

| #   | Rule                                                                                                                                                                                                                                                                         | Action |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 1   | `AWSManagedRulesAmazonIpReputationList`                                                                                                                                                                                                                                      | Block  |
| 2   | `AWSManagedRulesKnownBadInputsRuleSet`                                                                                                                                                                                                                                       | Block  |
| 3   | `AWSManagedRulesCommonRuleSet` with `SizeRestrictions_BODY`, `SizeRestrictions_QUERYSTRING`, `CrossSiteScripting_BODY`, `GenericRFI_QUERYARGUMENTS`, `GenericRFI_BODY`, `EC2MetaDataSSRF_QUERYARGUMENTS`, `EC2MetaDataSSRF_BODY`, `NoUserAgent_HEADER` overridden to _Count_ | Block  |
| 4   | Rate-based: 5000 requests / 5 min per IP                                                                                                                                                                                                                                     | Block  |

`GenericRFI_QUERYARGUMENTS` matters: MCP clients such as Claude Code authorize with
`redirect_uri=http://127.0.0.1:…`, which that rule would block. Sign-in brute force is limited by
Better Auth's own rate limiter; agents are rate-limited per agent by the server.

Create the web ACL **empty**, subscribe the distribution + web ACL (+ hosted zone) to the plan
(`aws pricing-plan-manager create-subscription --plan-family CloudFront --plan-tier FREE`), then add
the rules: a web ACL that already has rules outside the plan is rejected as not eligible.

A CloudFront Function on viewer-request redirects `www.menduch.com` to `menduch.com` (auth only
trusts the apex origin).

## 7. Check

- `https://menduch.com` loads; sign up; create a truco room; add a bot; play.
- `curl -i http://<static-ip>/api/games` → **403** (direct access blocked).
- Connect an agent: `claude mcp add --transport http menduch https://menduch.com/mcp`.

## Updates

```bash
sudo /opt/menduch/update.sh <full commit of main>
```

It asks for that exact version (`:sha-<commit>`), restarts, waits until `/api/health` answers with that
commit in `version`, and goes back to the version that was running if it does not. Without a commit it
takes the newest one of `main`. Migrations run on start; going back does not undo them, so a migration
should not remove what the version before still uses.

It does not use `:latest`: the registry can serve the previous image under that name for a few minutes.

The images come from `.github/workflows/image.yml`, which runs once CI has passed. On a server set up
before this, download `update.sh` again (see `setup.sh`).

## When it grows

Bigger Lightsail plan first. Then the managed architecture in [deploy-aws.md](deploy-aws.md)
(ECS + RDS + ElastiCache): same image, set `REDIS_URL` and run several tasks.

## Site statistics (optional)

The site counts its own visits: page views and visitors per day, where they come from, and matches
and players per day. There are no cookies and no IP addresses are stored: each visitor is a keyed
hash that changes every day.

To see them, add the email of your Menduch account to `/opt/menduch/.env` and run
`sudo /opt/menduch/update.sh`:

```
ADMIN_EMAILS=you@example.com
```

Then sign in and open `<public URL>/admin`. Visits made while signed in as an admin are not counted.

A server set up before this option existed also needs the `ADMIN_EMAILS` line of
`deploy/aws-lightsail/docker-compose.yml` in its `/opt/menduch/docker-compose.yml`.

## Google sign-in (optional)

1. In Google Cloud Console create an OAuth client of type "Web application".
2. Authorized JavaScript origin: your public URL (for example `https://menduch.com`).
3. Authorized redirect URI: `<public URL>/api/auth/callback/google`.
4. Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to `/opt/menduch/.env` and run
   `sudo docker compose up -d menduch`.

The "Continue with Google" button appears on the sign-in page once both values are set.
