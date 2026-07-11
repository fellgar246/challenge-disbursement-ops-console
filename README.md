# Disbursement Ops Console

Operations console for reviewing credit disbursement requests before funds are released. Operators can list pending requests, apply filters, approve or reject with audit logging, and inspect decision history.

This repository follows **Spec-Driven Development**: the documents in `specs/` define intended behavior before implementation. Shared Zod schemas and behavior-focused tests act as executable conformance checks at runtime.

The project was built with assistance from the **ChatGPT-5.6 Sol** and **Composer 2.5** AI models. Their output was reviewed and validated through automated tests and end-to-end checks.

## Features

- List disbursements with combined filters and cursor pagination
- Approve and reject with transactional state machine
- Idempotent replay (first-decision-wins) and `409` on conflicting actions
- Append-only audit log in detail view
- Optimistic UI updates with rollback on errors
- Non-production HTTP seed endpoint for demo data
- Automated tests: shared contracts, API unit/integration, frontend flows
- Full local delivery via Docker Compose

## Stack

- Node.js 20+, pnpm 9.15.4, TypeScript (strict)
- NestJS API, Next.js App Router, PostgreSQL 16, Prisma, Zod shared contracts
- TanStack Query, Radix UI dialogs
- Jest (API), Vitest (shared + web)
- Docker Compose for local full-stack delivery

## Architecture

```mermaid
flowchart LR
    Operator[Ops user] --> Web[Next.js operations console]
    Web --> API[NestJS API]
    API --> DB[(PostgreSQL)]
    Shared[Shared TypeScript contracts] -.-> Web
    Shared -.-> API
    Migrate[One-shot migrations] --> DB
    Compose[Docker Compose] --> DB
    Compose --> Migrate
    Compose --> API
    Compose --> Web
```

The browser calls the API directly at a host-visible URL (`http://localhost:3001`). Inside Docker, the API connects to PostgreSQL via the internal service hostname. Shared Zod contracts keep request/response shapes consistent between API and UI.

## Quick start (Docker Compose — preferred)

```bash
cp .env.example .env
docker compose up --build
curl -X POST http://localhost:3001/v1/disbursements/seed
open http://localhost:3000
```

| Service           | URL                          |
| ----------------- | ---------------------------- |
| Frontend          | http://localhost:3000        |
| API               | http://localhost:3001        |
| Health            | http://localhost:3001/health |
| PostgreSQL (host) | localhost:5433               |

Startup order: PostgreSQL healthy → migrations complete → API healthy → frontend.

### Operations

```bash
docker compose logs -f      # follow logs
docker compose ps           # service status
docker compose down         # stop, keep data
docker compose down -v      # destructive reset (deletes volume)
```

`docker compose down` preserves data in the `postgres_data` volume. Use `down -v` only when you want to wipe local data.

### Trade-off: frontend API URL

`NEXT_PUBLIC_API_URL` is embedded at Next.js build time. The Docker image is configured for local use (`http://localhost:3001`). A truly portable frontend image across environments would need runtime configuration or relative URLs.

## Local development (without full stack containers)

```bash
pnpm install
cp .env.example .env
cp .env.example apps/web/.env.local
docker compose up -d postgres   # PostgreSQL only
pnpm db:generate
pnpm db:migrate
pnpm db:seed                    # CLI seed (same logic as HTTP seed)
pnpm dev:api                    # http://localhost:3001
pnpm dev:web                    # http://localhost:3000
```

Or seed via HTTP after starting the API:

```bash
curl -X POST http://localhost:3001/v1/disbursements/seed
```

## Environment variables

Copy `.env.example` to `.env`. The example file documents host vs container values.

| Variable                                  | Purpose                                                   |
| ----------------------------------------- | --------------------------------------------------------- |
| `POSTGRES_*`                              | PostgreSQL credentials and host port (default 5433)       |
| `DATABASE_URL`                            | Host connection string (`127.0.0.1:5433` for local dev)   |
| `TEST_DATABASE_URL`                       | Isolated schema for integration tests                     |
| `PORT` / `API_PORT`                       | API port (default 3001)                                   |
| `WEB_PORT`                                | Frontend port (default 3000)                              |
| `CORS_ALLOWED_ORIGIN` / `FRONTEND_ORIGIN` | Allowed browser origin                                    |
| `NEXT_PUBLIC_API_URL`                     | Browser-visible API URL (build-time for Docker web image) |
| `NEXT_PUBLIC_OPS_ACTOR_ID`                | Demo operator sent as `X-Actor-Id`                        |

## Scripts

| Command                 | Description                                |
| ----------------------- | ------------------------------------------ |
| `pnpm lint`             | ESLint across workspace                    |
| `pnpm typecheck`        | TypeScript strict check                    |
| `pnpm test`             | Unit tests (shared, API, web)              |
| `pnpm test:integration` | API integration tests (real PostgreSQL)    |
| `pnpm build`            | Production builds                          |
| `pnpm db:generate`      | Generate Prisma client                     |
| `pnpm db:migrate`       | Apply migrations (`prisma migrate deploy`) |
| `pnpm db:seed`          | CLI ensure-only seed                       |
| `pnpm db:verify`        | Verify seed invariants                     |

## API overview

The machine-readable [OpenAPI 3.1 contract](specs/02-api.openapi.yaml) documents the published HTTP interface. Shared Zod schemas remain the executable validation boundary used by the applications.

| Method | Route                           | Purpose                                    |
| ------ | ------------------------------- | ------------------------------------------ |
| GET    | `/health`                       | Process health                             |
| GET    | `/v1/disbursements`             | List with filters and cursor pagination    |
| GET    | `/v1/disbursements/:id`         | Detail with audit log                      |
| POST   | `/v1/disbursements/:id/approve` | Approve pending (requires `X-Actor-Id`)    |
| POST   | `/v1/disbursements/:id/reject`  | Reject with reason (requires `X-Actor-Id`) |
| POST   | `/v1/disbursements/seed`        | Ensure demo data (non-production only)     |

### Examples

```bash
# Seed
curl -X POST http://localhost:3001/v1/disbursements/seed

# List pending
curl "http://localhost:3001/v1/disbursements?status=pending&limit=5"

# Approve
curl -X POST -H "X-Actor-Id: ops_demo" \
  http://localhost:3001/v1/disbursements/dsb_demo001/approve

# Reject
curl -X POST -H "Content-Type: application/json" -H "X-Actor-Id: ops_demo" \
  -d '{"reason":"Documentación incompleta"}' \
  http://localhost:3001/v1/disbursements/dsb_demo002/reject
```

## Data model and reasoning

**Current state in `disbursements`**: operators need fast list/filter queries on the latest status without replaying history.

**Separate `audit_events` table**: decisions are append-only records; mixing mutable state and immutable history in one table complicates invariants.

**Append-only at application level**: the API inserts audit events but never updates or deletes them. This is not enforced by database triggers.

**No event sourcing**: a narrow MVP does not need full replay; current-state queries and a decision log suffice.

**Constraints**: SQL `CHECK` constraints enforce positive amounts, currency format, and decision-field consistency by status. A unique constraint on `(disbursement_id, to_status)` prevents duplicate terminal audit rows.

**Public IDs**: prefixed identifiers (`dsb_*`) avoid exposing a database sequence and keep public identity independent from storage implementation. Demo identifiers are deterministic and should not be treated as unguessable security tokens.

## Idempotency and concurrency

- **Conditional update**: `UPDATE ... WHERE status = 'pending'`
- **Transaction**: decision update and audit insert are atomic
- **Re-read**: zero-row update triggers classification as replay or conflict
- **First-decision-wins**: replay returns `200` without mutating actor, timestamp, or reason
- **Opposite action**: returns `409 INVALID_STATE_TRANSITION`
- **One audit event** per successful new terminal transition
- **No `Idempotency-Key`**: sufficient for an internal console without external side effects; would add client keys before payment rails or webhooks

## UX trade-offs

- **Optimistic updates**: pending rows disappear immediately for responsiveness; server response is authoritative
- **Rollback**: `404`, `409`, network, and `500` restore prior UI state and refetch on conflict
- **Approve confirmation**: prevents accidental one-click approvals
- **Reject requires reason**: business rule for auditability; validated client- and server-side
- **`409` handling**: shows conflict message and refetches to show the winning decision
- **"Cargar más"** instead of infinite scroll: simpler accessibility and explicit pagination control
- **No real-time updates**: operators refresh or change filters; acceptable for MVP throughput

## Testing

| Suite           |   Count | Scope                                               |
| --------------- | ------: | --------------------------------------------------- |
| Shared          |      43 | Zod contracts, validators, cursor helpers           |
| API unit        |      18 | Mappers, cursor, fixtures, health                   |
| API integration |      35 | Real PostgreSQL: list, decisions, concurrency, seed |
| Web             |      20 | Filters, optimistic flows, rollback, detail         |
| **Total**       | **116** |                                                     |

Integration tests use an isolated `integration_test` schema. UI tests mock the API; HTTP end-to-end verification was run manually against the Docker stack. Browser visual inspection was **not executed** in this environment (no interactive browser available).

## With more time

- Authentication and RBAC
- Request assignment and workload routing
- Real-time updates (WebSocket/SSE)
- Outbox pattern for external effects
- Browser E2E automation (Playwright)
- Observability (structured metrics, tracing)
- Bulk actions and search
- CI/CD pipeline

### Possible AWS integration

- Deploy the API and containerized frontend on **Amazon ECS with AWS Fargate**, exposed through an **Application Load Balancer**.
- Move PostgreSQL to **Amazon RDS for PostgreSQL** with automated backups, Multi-AZ availability, and private networking.
- Use **Amazon Cognito** for operator authentication and map groups or claims to application roles.
- Store credentials in **AWS Secrets Manager** and inject them into tasks without committing secrets.
- Publish future payment or notification work through an outbox connected to **Amazon SQS** or **Amazon EventBridge**, with dead-letter queues for failed processing.
- Send logs, metrics, and alarms to **Amazon CloudWatch**; add distributed tracing with **AWS X-Ray** or OpenTelemetry.
- Run migrations as a one-shot ECS task before rolling out a new API version, and automate builds and deployments through a CI/CD pipeline targeting **Amazon ECR**.

## Production changes

- AuthN/AuthZ with session or token validation
- Secrets manager and TLS termination
- Production CORS allowlist
- Idempotency keys when external side effects exist
- Outbox for reliable downstream delivery
- Rate limiting, alerting, backups
- Migration pipeline with rollback strategy
- Database-level audit protection (read-only role for audit table)
- Load testing and SLOs

## Known limitations

- Demo actor via public env var — not authentication
- No RBAC, real-time updates, or external payment execution
- No cloud deployment or CI/CD in this repo
- Audit log append-only at application level only
- Unsigned cursor tokens; no snapshot isolation across pages
- Seed endpoint is local/non-production; disabled when `NODE_ENV=production`
- `/health` is process-level only (does not check database connectivity)
- `NEXT_PUBLIC_*` values are build-time in the Docker frontend image

## Time spent

<!-- TODO: add your actual/estimated total implementation time here -->

Estimated implementation time: _to be filled by author_.

## Final status

**MVP implemented**: state machine, idempotency, audit log, API, UI, tests, Docker Compose delivery, migrations, persistence, seed, and documentation.

**Out of scope**: auth, deployment, real-time, external integrations, Playwright.

**Verify**:

```bash
cp .env.example .env
docker compose up --build
curl -X POST http://localhost:3001/v1/disbursements/seed
pnpm lint && pnpm typecheck && pnpm test && pnpm test:integration && pnpm build
```
