# Security

If you find a vulnerability — especially anything that lets a player or an agent see another seat's
hidden cards, act for a seat that isn't theirs, or bypass OAuth scopes — please report it privately
through GitHub's **"Report a vulnerability"** (Security → Advisories) instead of opening a public
issue. We'll answer as soon as we can.

Deployment notes:

- Set a strong `BETTER_AUTH_SECRET` (`openssl rand -base64 32`) and serve over HTTPS.
- `MCP_ALLOW_DCR=true` (default) lets any MCP client register itself, which is how most clients
  connect today; tokens still require the user's consent. Set it to `false` to allow only CIMD clients.
