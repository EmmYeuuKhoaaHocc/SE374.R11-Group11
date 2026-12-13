# G7.3 Admin Authentication Implementation Plan

## Status

G7.2 architecture design is complete and intentionally contains no runtime authentication implementation. G7.3 is a proposed implementation plan that must wait for Backend contract approval.

## G7.1 baseline verification

The public API inspection found exactly one `ApiResponse<T>` declaration in `packages/api-client/src/types/api-response.ts`, exported from the package root. The six team-stated pagination types are exported from `packages/api-client/src/types/pagination.ts`; page and cursor response aliases are distinct.

The expected workspace test count is **86**, not 40:

| Workspace | Result from the latest `npm run test` | Test count |
| --- | --- | ---: |
| Admin Portal | Passed | 11 |
| E-Service | Passed | 11 |
| `@neuroscan/api-client` | Passed | 24 |
| `@neuroscan/ui` | 24 passed, 16 timed out at the default 5-second limit | 40 |
| **Total discovered** | **Root command exited 1 because of UI timeouts** | **86** |

The earlier “40 tests” report represented only the final UI workspace summary, not the aggregate monorepo total. The UI timeouts affect the existing UI test run and are unrelated to this architecture-only checkpoint; no UI test or configuration was changed.

## Proposed ownership and files

| Area | Proposed location | Responsibility |
| --- | --- | --- |
| Admin token store | `apps/admin-portal/src/app/auth/` private module | In-memory access-token get/set/clear only. |
| Admin auth adapter | `apps/admin-portal/src/app/auth/` | Login, refresh, logout, and current-user operations using confirmed DTOs. |
| Refresh coordinator | `apps/admin-portal/src/app/auth/` | Single-flight refresh, one-retry policy, generation/race protection. |
| Admin auth state | `apps/admin-portal/src/app/auth/` | Initializing, authenticated, unauthenticated, and temporary verification failure states. |
| Session query | Admin app provider/auth boundary | TanStack Query restoration and user-scoped cache handling. |
| Bearer transport | Admin opt-in request boundary | Attach memory token without changing generic API-client behavior. |
| Protected routes | Admin router boundary | UX gating only; Backend remains authorization authority. |
| Shared API types | `@neuroscan/api-client` | Response/error/pagination types only; no Admin session state. |

Exact filenames and public exports should be approved before implementation. The token store and Admin adapter should remain private to the Admin app unless a later reuse case is demonstrated.

## Dependency-ordered tasks

### G7.3-A — Confirm contracts

**Dependency:** Backend checklist approval.

Obtain and test the login, refresh, logout, current-user, error, token expiry, cookie, CSRF, and authorization contracts. Do not proceed on endpoint guesses.

### G7.3-B — Implement memory token boundary

**Depends on:** approved access-token field and lifecycle.

Add an Admin-only in-memory store with controlled operations, no persistence, no logging, and tests for set/get/clear and reload semantics.

### G7.3-C — Implement Admin adapter

**Depends on:** confirmed endpoint DTOs and cookie/credential rules.

Implement login, refresh, logout, and current-user retrieval. Preserve Backend `message` and validation details at the feature boundary. Do not alter shared `normalizeApiError` in this checkpoint unless a separately approved API-client change exists.

### G7.3-D — Implement refresh coordination

**Depends on:** G7.3-B and G7.3-C.

Implement single-flight refresh, one retry maximum, endpoint exclusions, replay-safety policy, logout generation protection, and session-expired events. Add concurrency tests.

### G7.3-E — Integrate Admin session state

**Depends on:** G7.3-C and approved current-user restoration.

Add the Admin auth boundary and TanStack Query session restoration. Distinguish unauthenticated from network/timeout verification failure. Clear and invalidate user-scoped queries on logout.

### G7.3-F — Integrate protected routing and UX

**Depends on:** G7.3-E and approved 401/403 behavior.

Add Admin login/session-expired/forbidden boundaries and safe return navigation. Do not change E-Service routing or implement Singpass.

## Test strategy

Required tests include:

- memory-only token store behavior and absence of browser persistence;
- login success/failure with confirmed DTOs;
- current-user restoration after reload;
- refresh success/failure and one-retry behavior;
- concurrent 401 requests sharing one refresh operation;
- refresh failure without infinite loops;
- 403 not triggering refresh;
- non-replayable requests not being retried;
- logout during refresh discarding stale results;
- logout query-cache cleanup;
- 401 versus 403 and network/timeout state distinctions;
- no token values in logs or URLs.

## Verification gate

Before G7.3 is considered complete:

- Backend contract fixtures are approved and tested.
- Admin and E-Service auth boundaries remain separate.
- Generic API-client behavior and UI APIs remain compatible.
- Admin Portal tests, full workspace tests, and both portal builds pass.
- Security review covers XSS exposure, CSRF, cookie attributes, safe redirects, token rotation, and logout races.

No G7.3 runtime implementation is included in this checkpoint.
