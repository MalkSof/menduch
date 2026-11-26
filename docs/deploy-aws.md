# Deploying Menduch on AWS

Menduch ships as **one container** (API + MCP + Socket.IO + web, single origin) plus Postgres and
Redis. Recommended setup:

```
Route 53 (menduch.example.com)
        │
   ALB (HTTPS, ACM certificate, idle timeout 120 s)
        │
   ECS Fargate service "menduch" (container :3000)  ──►  RDS PostgreSQL
        │                                           └──►  ElastiCache (Valkey/Redis)
   CloudWatch Logs · Secrets Manager · ECR
```

- WebSockets go through the ALB natively. The web client uses the WebSocket transport only, so no
  sticky sessions are needed, and Redis pub/sub fans updates out across tasks.
- Migrations run on startup (`MIGRATE_ON_START=true`, the default).
- MCP clients and OAuth use `BETTER_AUTH_URL` as the public base URL: it **must** be the real HTTPS
  URL (`https://menduch.example.com`), so the MCP resource is `https://menduch.example.com/mcp`.

## Resources

| Resource                            | Suggested size to start                                             | Notes                                                                                                                       |
| ----------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| ECR repository `menduch`            | —                                                                   | The deploy workflow pushes `:<git sha>` images.                                                                             |
| ECS cluster + Fargate service       | 1 task, 0.5 vCPU / 1 GB                                             | Scale tasks later; Redis makes it multi-instance safe.                                                                      |
| Application Load Balancer           | 1, HTTPS 443 → target group :3000                                   | Health check `GET /api/health`. Idle timeout ≥ 120 s. HTTP 80 → redirect to 443.                                            |
| ACM certificate                     | for your domain                                                     | DNS validation in Route 53.                                                                                                 |
| RDS PostgreSQL 18                   | `db.t4g.micro`, 20 GB gp3                                           | Private subnets; SG only from the ECS service SG.                                                                           |
| ElastiCache (Valkey or Redis OSS)   | `cache.t4g.micro`, 1 node                                           | Private subnets; SG only from the ECS service SG. Optional for a single task.                                               |
| Secrets Manager `menduch/prod`      | keys `BETTER_AUTH_SECRET`, `DATABASE_URL`, `REDIS_URL`              | Referenced by `deploy/aws/task-definition.json`.                                                                            |
| CloudWatch log group `/ecs/menduch` | 14–30 days retention                                                |                                                                                                                             |
| IAM role `menduch-ecs-execution`    | `AmazonECSTaskExecutionRolePolicy` + read the secret                |                                                                                                                             |
| IAM role for GitHub Actions (OIDC)  | trust `token.actions.githubusercontent.com`, repo `MalkSof/menduch` | ECR push + `ecs:RegisterTaskDefinition`, `ecs:UpdateService`, `ecs:DescribeServices`, `iam:PassRole` on the execution role. |
| Route 53 record                     | `menduch.example.com` → ALB (alias)                                 |                                                                                                                             |

## Steps

1. Create the resources above (Console, CDK or Terraform). Put RDS and ElastiCache in private subnets.
2. Secrets Manager `menduch/prod`:
   - `BETTER_AUTH_SECRET` — `openssl rand -base64 32`
   - `DATABASE_URL` — `postgres://USER:PASSWORD@<rds-endpoint>:5432/menduch?sslmode=require`
   - `REDIS_URL` — `rediss://<elasticache-endpoint>:6379` (TLS) or `redis://…`
3. Edit `deploy/aws/task-definition.json`: `ACCOUNT_ID`, `REGION`, your domain.
4. GitHub → Settings → Environments → `production` → variables: `AWS_REGION`, `AWS_ROLE_ARN`,
   `ECR_REPOSITORY` (`menduch`), `ECS_CLUSTER`, `ECS_SERVICE`.
5. Actions → **Deploy to AWS** → _Run workflow_.
6. Open `https://menduch.example.com`, sign up, and connect your agent to
   `https://menduch.example.com/mcp`.

## Cheaper alternative

For a hobby deployment, a single small EC2 / Lightsail instance running `docker compose up` behind a
reverse proxy with automatic HTTPS (e.g. Caddy) works too: set `PUBLIC_URL=https://your-domain` and a
real `BETTER_AUTH_SECRET`. You lose managed backups and zero-downtime deploys.
