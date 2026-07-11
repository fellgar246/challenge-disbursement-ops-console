# ADR 001: Idempotency for Disbursement Decisions

## Status

Accepted — implemented and covered by integration tests for concurrency, replay, and conflict. The final delivery also records manual HTTP checks against the local container stack.

## Context

Operations reviewers may retry approve/reject actions because of network timeouts, double-clicks, or client retries. Concurrent reviewers might attempt decisions on the same disbursement simultaneously. The system must avoid duplicate audit events and inconsistent terminal state while keeping the API simple for the MVP.

Authentication and external side effects such as payment rails or notifications are outside the MVP, but decision persistence must still be safe under retries and concurrent requests.

## Problem

How should the API handle:

1. Repeating the same approve or reject request?
2. Submitting the opposite action after a terminal decision?
3. Concurrent decision requests for the same disbursement?

## Options Considered

### A. Conditional update + transactional audit insert (selected)

Update the disbursement row only when `status = 'pending'`. In the same database transaction, insert an audit event when the update succeeds. If the update affects zero rows, re-read the disbursement and classify the request as an idempotent replay, a conflict, or a missing resource.

### B. Generic idempotency key table

Clients send `Idempotency-Key`; server stores request fingerprints and replays stored responses.

### C. Redis distributed locks

Acquire a lock per disbursement id before processing decisions.

### D. Optimistic UI only (no server idempotency)

Rely on the client to avoid retries; server always attempts blind updates.

## Decision

Adopt **Option A** with these rules:

1. **Conditional update**: `UPDATE ... WHERE id = ? AND status = 'pending'`.
2. **Database transaction**: decision update and audit insert occur atomically.
3. **Zero rows updated**: re-read current state.
   - Missing resource → **404 Not Found** (`DISBURSEMENT_NOT_FOUND`).
   - Same action semantics → **200 success**, no new audit event, no mutation of first-decision fields.
   - Opposite action → **409 Conflict** (`INVALID_STATE_TRANSITION`).
4. **Idempotent replay** treats an otherwise valid repeated approve or reject as success without duplicate side effects. Request validation still runs before replay classification, and the first successful decision remains authoritative.
5. **Defensive unique constraint** on `(disbursement_id, to_status)`. Audit transition checks limit `to_status` to terminal values, so the constraint prevents duplicate terminal audit rows under races.

## Consequences

### Positive

- No Redis or extra infrastructure for the challenge.
- Clients do not need to generate idempotency keys for MVP.
- Database remains the source of truth; logic is testable with integration tests.
- Concurrent writers converge on one persisted decision; other requests follow the re-read path.

### Negative

- Idempotency is defined relative to **current persisted state**, not arbitrary client keys.
- Reject idempotency preserves the first successful rejection even when a valid replay uses a different actor or reason.
- Re-read path adds a branch in application logic.

## Risks

| Risk                                    | Mitigation                                                        |
| --------------------------------------- | ----------------------------------------------------------------- |
| Race creates duplicate audit rows       | Transaction + unique constraint on terminal audit target          |
| Actor mismatch on replay                | Persist `decided_by` from first success; replays do not overwrite |
| Future external side effects on approve | Introduce idempotency keys before calling external systems        |

## Alternatives Discarded

| Alternative                      | Reason                                                             |
| -------------------------------- | ------------------------------------------------------------------ |
| Redis locks                      | Extra dependency; unnecessary for single-database MVP              |
| Generic idempotency key table    | More client contract surface than needed now                       |
| Mandatory client idempotency key | Friction for MVP; conditional update suffices for internal console |
| Distributed locks                | Out of scope; PostgreSQL transactions are enough                   |

## Production Note

If approve/reject later triggers external effects such as payments or webhooks, add client-provided idempotency keys and a durable outbox. The current database decision rules can remain unchanged, but they are not sufficient to guarantee delivery to an external system.
