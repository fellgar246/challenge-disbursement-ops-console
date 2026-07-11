# Testing Strategy

This strategy favors behavior-focused tests at the lowest layer that can provide meaningful confidence. Database concurrency and transaction behavior use real PostgreSQL; frontend interaction tests may mock HTTP at the network boundary.

## Test Layers

| Layer            | Scope                                                                    | Tools                              |
| ---------------- | ------------------------------------------------------------------------ | ---------------------------------- |
| Shared unit      | Domain rules, validation, parsing, and contracts                         | Vitest                             |
| API unit         | Mapping, cursor helpers, fixtures, and process health                    | Jest                               |
| API integration  | HTTP behavior, transactions, migrations, and real PostgreSQL             | Jest + PostgreSQL                  |
| UI               | Components and operator flows with a mocked API boundary                 | Vitest + Testing Library           |
| Local end-to-end | Running container stack and public HTTP behavior                         | Docker Compose + HTTP requests     |
| Browser review   | Layout, interaction, responsive behavior, and accessibility observations | Interactive browser when available |

## Test Isolation

- Integration tests use a dedicated schema or disposable database.
- Integration fixtures are created per suite or test; they do not depend on mutable development seed data.
- Tests must never point `TEST_DATABASE_URL` at development or production data.
- HTTP end-to-end checks may use deterministic demo records, but they must choose pending records at runtime rather than assume previous volume state.
- Browser review and HTTP end-to-end verification are reported separately; passing component tests does not imply a completed visual review.

## Shared and API Unit Coverage

- Lifecycle state validation and transition classification.
- Actor header normalization and validation boundaries.
- Rejection reason trimming and length boundaries.
- Query parsing, combined filters, and numeric validation.
- Cursor encode/decode behavior and malformed cursor rejection.
- Persistence-to-HTTP mapping, including nullable decision fields and audit history.
- Deterministic demo fixture counts and coherence.
- Process-level health response.

## API Integration Coverage

### Queries

- Deterministic ordering by `created_at DESC, id DESC`.
- Equal-timestamp tie-breaking without duplicates or gaps.
- Cursor pagination metadata and terminal-page behavior.
- Status, distributor, and inclusive amount filters individually and in combination.
- Empty results and stable response envelopes.
- Detail success, invalid identifier, and missing resource.
- Invalid limits, amount ranges, and cursors return stable `400` errors.

### Decisions and Concurrency

- Approving or rejecting a pending disbursement records terminal fields and one audit event.
- Same-action replay with otherwise valid inputs returns `200` and preserves the first actor, timestamp, and rejection reason.
- Opposite actions return `409 INVALID_STATE_TRANSITION`.
- Concurrent same-action requests converge on one decision and one audit event.
- Concurrent opposite actions yield one winner and one conflict.
- Failure to insert the audit event rolls back the state change.
- Audit history is ordered by `created_at ASC, id ASC`.

### Seed

- A clean seed creates the deterministic demo dataset.
- Repeated seed requests create no duplicates.
- Seed fills only missing deterministic records and events.
- Existing operator decisions, actors, timestamps, reasons, and audit events remain unchanged.
- The HTTP endpoint returns `404 ROUTE_NOT_AVAILABLE` in production configuration.

## UI Coverage

Priority automated flows:

- Pending is the default filter and applied filters synchronize with the URL.
- MXN values convert to minor units without floating-point errors.
- Approval requires confirmation and removes the pending row optimistically.
- Rejection validates and preserves the reason when a request fails.
- Conflict and network failures restore prior UI state.
- Successful decisions use the server response as authoritative state.
- Detail renders current state and audit history.
- API errors preserve stable codes and request identifiers for useful feedback.

Automated UI coverage does not currently assert every loading, empty, pagination, narrow-viewport, or accessibility case. Those are review targets rather than claims of complete automated coverage.

## Local End-to-End Verification

The running container stack must verify:

| Case                         | Expected result                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------ |
| Startup ordering             | PostgreSQL is healthy; migrations complete before API; web starts after API health   |
| API and web health           | API `/health` and web `/` return successful HTTP responses                           |
| Seed first and repeated runs | Missing demo data is created; subsequent run reports zero creations                  |
| List and pagination          | Pending records and cursor metadata are returned                                     |
| Approve and valid replay     | Both return `200`; first decision fields and one audit event are preserved           |
| Reject and valid replay      | Both return `200`; first actor, reason, timestamp, and one audit event are preserved |
| Opposite action              | Returns `409` without another audit event                                            |
| Seed after decisions         | Decisions and audit history remain unchanged                                         |
| Restart persistence          | Data survives stop/start without volume removal                                      |
| CORS preflight               | Local frontend origin, methods, and required headers are allowed                     |
| Production seed protection   | Production configuration returns `404`                                               |
| Error samples                | Invalid query, identifier, actor, and body return stable errors with request IDs     |

## Browser Review

When an interactive browser is available, review:

- Desktop and narrow viewport layout.
- Filters, URL restoration, and "Cargar más".
- Approval and rejection dialogs, keyboard focus, Escape, and labels.
- Optimistic updates, conflict rollback, and network rollback.
- Detail state, rejection reason, and audit history.
- Loading, empty, error, and feedback states.

If no interactive browser is available, the final report must state that this review was not executed. Browser automation must not be added solely to conceal that limitation.

## Current Automated Counts

| Suite           |   Tests |
| --------------- | ------: |
| Shared          |      43 |
| API unit        |      18 |
| API integration |      35 |
| Web             |      20 |
| **Total**       | **116** |

Counts are descriptive, not a coverage guarantee. The repository does not claim 100% coverage or comprehensive browser automation.

## Not Required for the MVP

- Full visual regression testing.
- A large Playwright or Cypress suite.
- Performance and load testing.
- Whole-page snapshot tests without behavior assertions.
- Tests of framework or third-party implementation details.
