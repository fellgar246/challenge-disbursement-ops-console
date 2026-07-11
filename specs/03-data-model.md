# Data Model

This document defines the conceptual PostgreSQL model and its invariants. Persistence naming may follow ORM conventions; the public HTTP representation remains `snake_case`.

## Disbursements

Stores the current state of each disbursement request.

### Required Data

| Concept       | Purpose                                                     |
| ------------- | ----------------------------------------------------------- |
| Identity      | Public prefixed identifier (not an exposed auto-increment). |
| Tendero       | Shopkeeper reference.                                       |
| Distribuidor  | Distributor reference for filtering.                        |
| Amount        | Positive integer in minor units.                            |
| Currency      | Three-letter code.                                          |
| Status        | Current lifecycle state.                                    |
| Created at    | Immutable creation timestamp.                               |
| Decided at    | Terminal decision timestamp.                                |
| Decided by    | Actor of the first successful decision.                     |
| Reject reason | Trimmed reason when rejected.                               |

### Constraints and Justification

| Constraint                                                      | Justification                                                                                  |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `amount_cents > 0`                                              | Zero or negative disbursements are invalid.                                                    |
| `currency ~ '^[A-Z]{3}$'`                                       | Enforces ISO-like three-letter codes at rest.                                                  |
| `status IN ('pending','approved','rejected')`                   | Limits states to the defined machine.                                                          |
| Pending ⇒ decision fields null                                  | Prevents partial decision data on open requests.                                               |
| Approved ⇒ `decided_at`, `decided_by` set; `reject_reason` null | Approval never carries a rejection reason.                                                     |
| Rejected ⇒ all decision fields set including reason             | Rejection must be fully attributed and explained.                                              |
| Valid terminal transitions enforced by application transactions | Prevents terminal-to-terminal and terminal-to-pending transitions through the supported API.   |
| Audit uniqueness per terminal target                            | Prevents duplicate audit rows for the same outcome; it is not a complete lifecycle constraint. |

Some cross-field rules are enforced with SQL `CHECK` constraints because the ORM schema alone may not express them completely.

## Audit Events

Append-only decision log linked to a disbursement.

### Required Data

| Concept         | Purpose                               |
| --------------- | ------------------------------------- |
| Identity        | Unique event identifier.              |
| Disbursement FK | Associates event with a disbursement. |
| From status     | State before transition.              |
| To status       | State after transition.               |
| Actor           | Who performed the action.             |
| Created at      | Event timestamp (no update column).   |
| Reason          | Optional; populated for rejections.   |

### Append-Only Semantics

- Application code inserts audit events; it does not update or delete them.
- Each successful **new** terminal transition produces exactly one audit row.
- Replays and conflicts do not create additional audit rows.

### Isolation and Concurrency

Under PostgreSQL's default `READ COMMITTED` isolation, conditional updates guarded by `status = 'pending'` serialize competing writes on the disbursement row. One transition wins; a request that updates zero rows re-reads the committed state and is classified as an idempotent replay or a conflict. External side effects would require an additional idempotency boundary.

### Defensive Terminal Uniqueness

A unique constraint on `(disbursement_id, to_status)` prevents duplicate audit rows for the same terminal outcome if concurrent writers race. Audit transition checks restrict `to_status` to `approved` or `rejected`.

This constraint supports idempotency but does not encode the complete one-decision lifecycle: if application rules were bypassed, the database could still contain one approved and one rejected event for the same disbursement. Conditional updates and transactional application logic enforce that stronger invariant in the supported write path.

## Indexes

| Index purpose              | Columns (conceptual)                 | Justification                                               |
| -------------------------- | ------------------------------------ | ----------------------------------------------------------- |
| List by status and recency | `(status, created_at DESC, id DESC)` | Status-filtered list with stable ordering.                  |
| Unfiltered list ordering   | `(created_at DESC, id DESC)`         | Keyset pagination when no status filter is applied.         |
| Filter by distributor      | `(distribuidor_id)`                  | Supports distributor filter combined with other predicates. |
| Filter by amount           | `(amount_cents)`                     | Supports min/max amount range filters.                      |
| Audit by disbursement      | `(disbursement_id, created_at)`      | Detail/history reads ordered chronologically.               |

The unfiltered ordering index is necessary because the status-leading index cannot efficiently serve queries without a `status` predicate.

Avoid additional indexes until query patterns justify them.

## Rejected Approaches

| Approach                                  | Why not used                                                                              |
| ----------------------------------------- | ----------------------------------------------------------------------------------------- |
| Full event sourcing                       | Excessive for this challenge; current state queries would require replay.                 |
| Single table for current state and events | Mixes mutable and append-only concerns; harder to enforce invariants.                     |
| Derived status only from audit log        | Complicates list/filter performance and pending-state representation.                     |
| Exposed auto-increment public IDs         | Exposes the database sequence; prefixed public IDs keep persistence identity independent. |

## ORM and Migration Boundary

When Prisma cannot declare a constraint directly:

1. Generate the migration from the schema.
2. Edit the migration SQL to add `CHECK` and partial/unique constraints.
3. Document the limitation here and keep the Prisma schema aligned conceptually.

Manual SQL additions cover amount, currency, status/decision consistency, valid audit transitions, and defensive terminal-event uniqueness.

## Local Persistence and Migrations

### Migration Strategy

- Migrations are versioned SQL files applied with `prisma migrate deploy` (non-interactive).
- In the local container environment, a one-shot migration process runs after PostgreSQL is healthy and before the API starts.
- Migration failure exits with a non-zero code and prevents API startup.
- Migrations are never generated during container startup.
- Seed is not part of migration; it remains an explicit HTTP or CLI operation.

### Persistence

- PostgreSQL data is stored in a named local volume.
- `docker compose down` stops containers but retains data.
- `docker compose down -v` destroys the volume and all local data.
- `pnpm db:reset` is a separate destructive host command for development.

### Durability Limitations

- Local Docker volume persistence is for development and evaluation only.
- No backup, restore, or replication strategy is implemented.
- Audit append-only semantics are enforced at the application level, not by database triggers.
