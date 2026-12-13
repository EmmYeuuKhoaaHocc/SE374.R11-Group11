# G7 Authentication and API Contract Implementation Plan

This plan starts after the G7.0 audit. It is dependency-aware and stops before implementation until the architecture and Backend contract are approved.

## G7.0 — Contract audit and architecture proposal

**Status: COMPLETE in this worktree.**

Deliverables:

- `AUTH_CONTRACT_AUDIT.md`
- `API_RESPONSE_CONTRACT.md`
- `AUTH_ARCHITECTURE_PROPOSAL.md`
- `AUTH_OPEN_QUESTIONS.md`
- this plan

No runtime files were changed. Review and approval of the P0 questions is the gate for the next checkpoint.

## G7.1 — Shared API response foundation

**Depends on:** approval of `ApiResponse<T>` semantics and error representation.

**Status: COMPLETE for the agreed response type; pagination metadata remains pending Backend confirmation.**

Planned changes:

1. Add `packages/api-client/src/types/api-response.ts` with the provided interface unchanged.
2. Export the type from the `@neuroscan/api-client` package root.
3. Extend `ApiError` only to preserve suitable server `message`, `errors`, error code, and raw response metadata.
4. Preserve existing error kinds (`http`, `network`, `timeout`, `cancelled`, `unknown`), status handling, retry classification, cancellation behavior, and public APIs.
5. Support the approved official NeuroScan response contract and any explicitly documented legacy exceptions; do not infer legacy behavior from the personal `BackEnd/` project.
6. Add meaningful tests for the public type contract, error adaptation, and
   the feature-boundary `unwrap` helper.

Completed in G7.1:

- Added and publicly exported `ApiResponse<T>` without changing field names or types.
- Added compile-time contract tests for typed data, `data: null`, and string validation errors.
- Implemented and publicly exported the six team-stated pagination target types without adding fields or endpoints.
- Kept page-based and cursor-based usage explicitly separate; live endpoint adoption remains unconfirmed.

Do not unwrap responses in the global Axios interceptor or refresh credentials
there. Feature API services must use `unwrap` for enveloped JSON data and
must handle documented no-content responses separately.

## G7.2 — Shared session foundation

**Depends on:** confirmed session cookie/`/me` contract, cookie security and CSRF decisions, and G7.1 transport metadata.

Planned changes:

1. Add shared session/user types and a narrow session service in an appropriate frontend shared package.
2. Implement session restoration through TanStack Query without persistent token storage.
3. Define the four session states: pending, authenticated, unauthenticated, and temporary unavailable.
4. Add an `AuthProvider`/equivalent boundary and `useSession()` contract at the app layer.
5. Add coordinated logout and user-scoped query cleanup.
6. Add tests for restoration, network failure, 401, logout, and cache invalidation.

No provider-specific login flow belongs in the shared package.

## G7.3 — Portal authentication integration

**Depends on:** confirmed Admin and Singpass provider endpoints, callback ownership, redirect allowlists, and session cookie behavior.

Admin Portal owns the enterprise-provider adapter and login entry. E-Service owns the Singpass adapter and login entry. Each adapter must use the confirmed Backend flow, preserve safe return navigation, avoid token persistence, and expose only the shared session interface.

## G7.4 — Protected routing and session UX

**Depends on:** G7.2 and G7.3.

Planned changes:

- protected route boundaries per portal;
- authentication loading and unauthenticated screens;
- coordinated 401 revalidation without a blanket interceptor redirect;
- explicit 403/Forbidden presentation;
- expired-session and logout UX;
- retryable network failure state during session restoration;
- safe, same-origin return navigation.

Frontend guards are UX boundaries only; Backend authorization remains authoritative.

## G7.5 — Integration and security verification

**Depends on:** G7.4 and a testable Backend/provider environment.

Verification should include:

- API envelope and officially documented error-contract tests;
- mocked provider start/callback/logout tests;
- session restoration and logout lifecycle tests;
- cookie/proxy checks with HTTPS and credential behavior;
- CSRF and origin checks for state-changing requests;
- 401/403 behavior and redirect-loop checks;
- no token/session data in localStorage, sessionStorage, or logs;
- Admin and E-Service builds and full workspace tests.

## Proposed verification commands

From the repository root after implementation begins:

```text
npm run test -w @neuroscan/api-client
npm run test
npm run build
```

The exact typecheck command should follow the package scripts in the approved implementation branch. G7.0 itself is a documentation checkpoint and does not claim runtime auth verification.

## Ownership and review gates

- Backend team: answer P0/P1 contract and security questions; publish the authoritative response/auth contract.
- Frontend architecture owner: approve the session model and shared API-client boundary.
- Admin Portal owner: approve enterprise-provider and protected-route adapter design.
- E-Service owner: approve Singpass-provider and protected-route adapter design.
- UI owner: verify that no auth/session dependency enters `@neuroscan/ui`.

The next implementation wave must not start until the browser token model, provider endpoints, cookie isolation, CSRF strategy, and response/error contract are approved.
