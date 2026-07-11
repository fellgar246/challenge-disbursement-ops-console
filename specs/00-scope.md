# MVP Scope

## Problem

An operations team reviews credit disbursement requests for shopkeepers (tenderos) before funds are released. Each disbursement must be approved or rejected, with decisions recorded durably.

## MVP Objective

Deliver a small, complete full-stack console where operators can list, inspect, approve, and reject disbursements. State transitions must be correct, decisions must be auditable, and the UI must behave predictably on success, conflict, server failure, and network failure.

## Primary Actors

- **Operations reviewer**: views pending disbursements and records approve/reject decisions.
- **System**: persists state, enforces invariants, and exposes a stable HTTP API and UI.

## Mandatory Scope

- Disbursement lifecycle with a strict state machine (`pending` → `approved` | `rejected`).
- List and detail queries with filters and cursor pagination.
- Approve and reject actions with transactional persistence.
- Append-only audit log for decisions.
- Idempotent replay of the same decision; conflicting opposite actions return `409 Conflict`.
- Shared TypeScript contracts between API and UI.
- PostgreSQL persistence with database-level constraints where needed.
- Docker Compose for the full local stack (PostgreSQL, migrations, API, frontend).
- An explicit HTTP endpoint that ensures deterministic demo data exists in non-production environments.
- Automated tests for critical domain, API, persistence, concurrency, and UI behavior.
- Accessible labels, keyboard-operable dialogs, visible focus, and text-based status feedback.

## Out of Scope

- Authentication and RBAC.
- Redis, message queues, or distributed locks.
- Event sourcing, CQRS, or microservices.
- Cloud deployment infrastructure.
- External payment or banking integrations.
- Advanced visual design beyond a functional operations console.

## Delivery Principles

Prefer a narrow vertical slice that works end-to-end over broad scaffolding with incomplete behavior. Every block should add verifiable value without speculative abstractions.

The final repository must favor:

1. Functional correctness.
2. Reproducible local startup.
3. Durable persistence and safe migrations.
4. Honest verification and documentation.
5. Focused implementation over architectural expansion.

## Global Definition of Done

The MVP is done when:

1. Operators can review pending disbursements and record decisions safely.
2. The API enforces lifecycle transitions transactionally; database constraints preserve valid row shapes and defend against duplicate same-target audit events.
3. Repeated identical decisions are idempotent; opposite decisions after a terminal state fail predictably.
4. Automated tests cover the state machine, idempotency, concurrency, and key UI flows.
5. Local setup is reproducible with documented commands.
6. Specifications define intended behavior, while shared validation contracts and behavior-focused tests provide executable conformance checks.

## Priority Under Time Constraints

If time is limited, prioritize in this order:

1. **State machine** — only valid transitions; terminal states are immutable.
2. **Idempotency** — replay of the same action succeeds without duplicate side effects.
3. **Transactional persistence** — decision and audit event written atomically.
4. **Audit log** — append-only record of decisions.
5. **UI states and rollback** — optimistic updates with conflict/network rollback.
6. **Useful tests** — behavior-focused coverage, not trivial assertions.
7. **README with reasoning** — how to run and verify the system.

Do **not** prioritize advanced visual design over functional consistency.

## Final Deliverable

The completed MVP includes:

- Full-stack Docker Compose: PostgreSQL, one-shot migrations, API, and frontend.
- Reproducible multi-stage container images for API and web.
- Safe migration execution before API startup; no automatic seed on boot.
- HTTP seed endpoint available in local Docker; disabled in production configuration.
- Named volume persistence across restarts; destructive reset requires explicit volume removal.
- End-to-end HTTP verification against the containerized stack.
- Final README with architecture, trade-offs, limitations, and validation commands.
- Specifications reconciled with implemented behavior.
- The existing host-based development workflow alongside the preferred containerized workflow.

## Final Limitations

- The actor header is a demo mechanism, not authentication.
- Health checks prove process availability; the API health response does not query PostgreSQL.
- Cursor pagination has no signed cursor or cross-page snapshot.
- Audit events are append-only through application behavior, not database permissions or triggers.
- Browser automation, cloud deployment, CI/CD, and production operations remain outside the MVP.
