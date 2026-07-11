# UI Behaviour

This document defines the user-visible behavior of the final operations console. It intentionally avoids coupling the contract to specific UI components or repository paths.

## Console Header

The main page presents:

- Product title and brief description.
- Current demo operator identifier (not a secure session).
- Filter form, disbursements table, pagination, and decision feedback.

The interface is presented in Spanish. The demo operator is shown as contextual information, for example: `Operador: ops_demo`.

## Disbursements Table

The main view presents a tabular list of disbursements with at least:

- Public identifier
- Tendero identifier
- Distributor identifier
- Amount (formatted from minor units using `Intl.NumberFormat` for MXN)
- Status (textual badge: Pendiente, Aprobada, Rechazada)
- Creation timestamp in a human-readable format
- Actions for pending rows only

Pending rows expose approve and reject actions. Terminal rows are read-only, show a brief decision summary, and link to detail for the full timestamp, rejection reason, and audit history.

## Filters

Operators can filter the list by:

- `status` — default initial value is `pending`; "Todos los estados" omits the status filter from API requests.
- `distribuidor_id` — exact match after trim; empty value is omitted.
- `amount_min_cents` and `amount_max_cents` — entered as MXN amounts in the UI, converted to centavos without floating-point errors.

Filters combine with cursor pagination. Changing filters resets pagination to the first page (null cursor).

Filter inputs retain draft values until the operator selects "Aplicar filtros". "Limpiar filtros" restores the initial pending view.

### URL Synchronization

Applied filters are reflected in URL query parameters using `status`, `distribuidor_id`, `amount_min_cents`, and `amount_max_cents`. The UI-only value `status=all` represents the absence of an API status filter and makes that selection unambiguous across reload and browser navigation. Invalid URL values are normalized or ignored without making the page unusable. Pagination cursors are not stored in the URL.

### Amount Conversion

The UI accepts integers and up to two decimal places for MXN amounts. Negative values, more than two decimals, non-numeric text, inverted ranges, and unsafe values are rejected client-side. The backend remains authoritative for server-side validation.

## Loading State

During the initial request, the table area shows a visible loading indicator and exposes its busy state accessibly. The empty state must not flash before the first response.

During "Cargar más", existing rows remain visible and the button shows loading feedback.

## Error State

When the list request fails:

- Show a clear error message with retry.
- Do not silently show an empty table for server/network failures.
- Preserve applied filters.
- Show request ID when available.
- If a subsequent page fails, keep previously loaded pages and show error near pagination with retry.

## Empty State

When the request succeeds with zero rows:

- Show an explicit empty state message.
- For pending without extra filters: "No hay dispersiones pendientes por revisar."
- With filters: "No encontramos dispersiones con estos filtros."
- Include a "Limpiar filtros" action.

## Cursor Pagination

Pagination uses an accessible "Cargar más" button rather than infinite scroll:

- Uses `next_cursor` from the last page.
- Disabled while loading.
- Hidden when `has_more` is false.
- No duplicate rows across pages.
- No page numbers or total count.
- Filter changes reset pages.

## Approve Confirmation

Approving requires explicit confirmation:

- The dialog summarizes the disbursement identifier, tendero or distributor, amount, and action.
- Confirming submits the approval; cancelling closes the dialog without mutation.
- While submitting, confirmation is disabled and the UI shows "Aprobando…" to prevent duplicate submissions.
- On success, the dialog closes, feedback is shown, and the server response becomes authoritative.

## Reject Modal

Rejecting opens a modal that:

- Shows disbursement context.
- Requires a non-empty reason textarea.
- Validates minimum length (3 characters after trim) and maximum (500 characters) client-side.
- Disables submit while invalid or in flight.
- On success: close modal, clear reason, show feedback.
- On failure: keep modal open, preserve reason, show error, rollback optimistic state.

## Optimistic Updates

After approve or reject is confirmed:

1. The UI preserves enough prior state to restore the view if the request fails.
2. Under the pending filter, the affected row disappears immediately.
3. When all statuses are visible, the row displays the provisional terminal state.
4. Actions are disabled only for the affected row while its request is in flight.

Provisional decision fields may be set temporarily for display only. No audit events are invented in the frontend cache.

### Success

- Replace provisional values with the server response.
- Refresh affected data to recover the authoritative list and audit history.
- Do not duplicate rows or invent audit events.

### Rollback

If the API returns an error or the network fails:

- Restore all affected snapshots.
- Show actionable error message.
- Re-enable row actions when appropriate.

## Error Handling by Code

| Condition            | UI behaviour                                                                                                                                                                                   |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `404 Not Found`      | Roll back optimistic state; show "La dispersión ya no está disponible."; invalidate list and detail.                                                                                           |
| `409 Conflict`       | Roll back optimistic state; show conflict message about another operator's decision; invalidate list and detail; close approve dialog; keep reject reason until user closes or data refreshes. |
| Network failure      | Roll back; show retryable message; do not mark as decided; keep reject modal open with reason.                                                                                                 |
| `500` / server error | Roll back; show retryable message; keep reject modal open with reason.                                                                                                                         |

Request ID may be shown secondarily as "Referencia: req_example".

## Pending Filter Behaviour After Decision

When the active filter is `status=pending` and a disbursement is successfully decided:

- Remove the row from the current view immediately (optimistic) and after server confirmation.
- Show brief success feedback.

If the decision fails, the row remains pending with rollback.

## Detail View

Accessible from the table, showing:

- Identifier, tendero, distributor, amount, currency, status, creation timestamp, decision timestamp, actor, and rejection reason when present.
- Audit history in server order, including source status, target status, actor, timestamp, and reason when present.
- Link back to the console.
- No approve/reject actions from detail.

Detail handles loading, error, `404`, empty audit log, and populated audit log.

## Accessibility Basics

- Keyboard operable actions and modal focus management.
- Dialog role, `aria-modal`, accessible name, initial focus, Escape to close, focus restore on close.
- Labels associated with filter inputs and reject reason textarea.
- Error messages associated with the reason textarea.
- Status conveyed with text, not color alone.
- Decision feedback via `aria-live` region.
- Sufficient contrast for primary actions and error text.

## Demo Actor

The console sends `X-Actor-Id` from a public environment variable. This is not authentication. No login, cookies, or local storage for the actor. The backend validates the header.
