# Domain Model

This document defines the disbursement domain conceptually. It is independent of ORM schemas, framework modules, or implementation file layout.

## Disbursement

A disbursement represents a credit payout request that requires an operations decision before funds may proceed.

### Public Fields

| Field             | Type                 | Purpose                                                      |
| ----------------- | -------------------- | ------------------------------------------------------------ |
| `id`              | string               | Stable public identifier (e.g. `dsb_abc123`).                |
| `tendero_id`      | string               | Shopkeeper receiving the credit.                             |
| `distribuidor_id` | string               | Distributor associated with the request.                     |
| `amount_cents`    | integer              | Amount in minor currency units; must be positive.            |
| `currency`        | string               | Three-letter uppercase currency code (the MVP uses `MXN`).   |
| `status`          | enum                 | Current lifecycle state.                                     |
| `created_at`      | ISO datetime         | When the disbursement was created.                           |
| `decided_at`      | ISO datetime \| null | When the terminal decision was recorded; null while pending. |
| `decided_by`      | string \| null       | Actor who recorded the decision; null while pending.         |
| `reject_reason`   | string \| null       | Human-readable rejection reason; null unless rejected.       |

Example:

```json
{
  "id": "dsb_abc123",
  "tendero_id": "usr_xyz789",
  "distribuidor_id": "dist_001",
  "amount_cents": 250000,
  "currency": "MXN",
  "status": "pending",
  "created_at": "2026-05-20T10:30:00Z",
  "decided_at": null,
  "decided_by": null,
  "reject_reason": null
}
```

### Allowed Statuses

- `pending` — awaiting operations decision.
- `approved` — funds may proceed; terminal state.
- `rejected` — request denied; terminal state.

### State Invariants

| Status     | `decided_at`     | `decided_by`     | `reject_reason`  |
| ---------- | ---------------- | ---------------- | ---------------- |
| `pending`  | must be null     | must be null     | must be null     |
| `approved` | must be non-null | must be non-null | must be null     |
| `rejected` | must be non-null | must be non-null | must be non-null |

### Amount Rules

- `amount_cents` must be a positive integer (`> 0`).
- Amounts are stored and compared in minor units to avoid floating-point errors.

### Currency Rules

- `currency` must be exactly three uppercase ASCII letters (`^[A-Z]{3}$`).
- Demo data uses `MXN`; the model permits other three-letter uppercase currency codes.

### Decision Rules

- Only `pending` disbursements may transition to `approved` or `rejected`.
- `approved` and `rejected` are terminal; no further transitions are valid.
- The actor performing a decision is identified by `X-Actor-Id` until real authentication exists.

### Timestamp Semantics

- `created_at` is set once at creation and never changes.
- `decided_at` is set exactly when a terminal decision is first persisted successfully.
- After normal request validation, an idempotent replay of the same terminal decision leaves `decided_at` and all other first-decision fields unchanged.

## Query Semantics

### List Ordering

All list results are ordered deterministically by:

```text
created_at DESC
id DESC
```

When two disbursements share the same `created_at`, `id` provides a stable tie-breaker. Clients must not assume offset pagination.

### Filters

Optional query filters combine with logical **AND**:

| Filter             | Semantics                                                     |
| ------------------ | ------------------------------------------------------------- |
| `status`           | Exact match on lifecycle state. Omitted returns all statuses. |
| `distribuidor_id`  | Exact match after trimming surrounding whitespace.            |
| `amount_min_cents` | Inclusive lower bound (`amount_cents >= min`).                |
| `amount_max_cents` | Inclusive upper bound (`amount_cents <= max`).                |

When both amount bounds are present, `amount_min_cents` must not exceed `amount_max_cents`.

### Cursor Pagination

- Pagination uses opaque keyset cursors, not offsets.
- A cursor represents the boundary of the last item returned on the current page.
- Clients must restart pagination when filters change; cursors are not portable across different filter sets.
- The API fetches `limit + 1` rows internally to detect a further page without computing a global total.
- `next_cursor` is derived from the last item included in `data`; `has_more` is `false` on the terminal page.
- Cursors are validated but not cryptographically signed. Malformed values are rejected with `400`; a syntactically valid cursor is not proof of client authenticity.

### Consistency Trade-off

List pagination does not provide snapshot isolation across pages. Concurrent inserts or status changes may alter which records appear on later pages. This is acceptable for the operations console MVP.

### Detail Query

`GET /v1/disbursements/:id` returns the disbursement resource with its append-only `audit_log`, ordered by `created_at ASC, id ASC`. The list endpoint does not include audit history.

### Decision Actor Semantics

- `X-Actor-Id` is required on approve and reject.
- The header value is trimmed; empty, oversized, or unsafe values return `400`.
- `decided_by` stores the actor identifier from the request that caused the **first** successful terminal transition.
- Idempotent replays do not overwrite `decided_by`, `decided_at`, or `reject_reason` with different request values.

### Demo UI Actor

Until authentication exists, the operations console sends a configurable demo actor identifier from a public environment variable. This identifies the recorded demo actor but is not a secure identity or session. The API remains authoritative for header validation.

## State Machine

Valid transitions:

```text
pending → approved
pending → rejected
```

All other transitions are invalid, including:

- `approved → rejected` or `approved → pending`
- `rejected → approved` or `rejected → pending`
- `pending → pending` (no-op mutations are not decision transitions)

### Transition, Replay, and Conflict

| Scenario              | Expected behavior                                                                                                                                                                                                                                           |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **New transition**    | Disbursement is `pending`; approve or reject succeeds, persists terminal state, and appends one audit event.                                                                                                                                                |
| **Idempotent replay** | For an otherwise valid request, the disbursement is already in the requested terminal state; the API returns success without duplicating audit events or mutating first-decision fields, even when replay uses a different valid actor or rejection reason. |
| **Opposite action**   | Disbursement is already `approved` and client sends reject (or vice versa); API returns `409 Conflict` with `INVALID_STATE_TRANSITION`.                                                                                                                     |

Approve requires no request body. Reject replay succeeds when the disbursement is already rejected and the replay request still contains a valid actor and reason. The valid replay values may differ, but the first successful rejection remains authoritative. Missing or invalid replay inputs return `400` before idempotency is evaluated.

## Rejection

When rejecting:

- `reject_reason` is **required**.
- Leading and trailing whitespace is trimmed before validation and persistence.
- After trim, the reason must contain at least **3** characters.
- Maximum length is **500** characters after trim.
- The persisted reason is the trimmed value from the **first** successful rejection.

## Audit Event

An audit event is an append-only record of a state transition decision.

| Field             | Type           | Purpose                                               |
| ----------------- | -------------- | ----------------------------------------------------- |
| `id`              | string         | Unique event identifier.                              |
| `disbursement_id` | string         | Associated disbursement.                              |
| `from_status`     | enum           | Status before the transition.                         |
| `to_status`       | enum           | Status after the transition.                          |
| `actor_id`        | string         | Actor who performed the action.                       |
| `created_at`      | ISO datetime   | When the event was recorded.                          |
| `reason`          | string \| null | Rejection reason when applicable; null for approvals. |

### Audit Log Principles

- Events represent **decisions that occurred**; they are never updated or deleted by application logic.
- Operators cannot edit the audit history through the application.
- The lifecycle permits one successful decision event in total per disbursement.
- The database defensively prevents duplicate events for the same terminal target. It does not independently prevent one approved and one rejected event if application transition rules are bypassed.
- Append-only behavior is enforced by application code and constraints that prevent duplicate terminal outcomes; database triggers or dedicated write permissions are not part of the MVP.
