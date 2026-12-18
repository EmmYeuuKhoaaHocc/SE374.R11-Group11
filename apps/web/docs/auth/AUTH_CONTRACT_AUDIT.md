# NeuroScan Authentication Contract Audit

## Scope and evidence policy

This is the corrected G7.0 audit. The repository's `BackEnd/` directory is a personal learning project, not the official NeuroScan Backend. It is **not applicable evidence** for NeuroScan architecture and must not be used to infer NeuroScan endpoints, authentication, cookies, errors, authorization, or deployment behavior.

No authentication, routing, Axios, or runtime API behavior was changed.

- **CONFIRMED** — verified from an official NeuroScan source or an explicit project-owned contract artifact. No official NeuroScan Backend source was available for this audit.
- **TEAM-STATED** — provided by the NeuroScan project specification/team and not independently verified against the official Backend.
- **PROPOSED** — recommended frontend architecture or future implementation direction.
- **UNKNOWN** — requires confirmation from the official NeuroScan Backend team.

## Official NeuroScan authentication contract status

No official NeuroScan Backend source, OpenAPI document, deployed contract, or Backend-team-owned test suite was available in this repository. Therefore the following are **UNKNOWN**, not negative findings:

- authentication start endpoints;
- Admin custom-authentication endpoint payloads and callback/redirect behavior;
- E-Service Singpass integration and callback behavior;
- current-session endpoint and response shape;
- logout endpoint and invalidation semantics;
- session cookie name, Domain, Path, Secure, HttpOnly, SameSite, lifetime, and rotation;
- 401 and 403 response status/body behavior;
- roles and permissions endpoint or current-user claims;
- CSRF protection and allowed origins;
- API response envelope coverage and error format;
- development/proxy URL and callback configuration.

The personal `BackEnd/` project may contain similarly named routes or implementation details, but those details are explicitly excluded from the NeuroScan contract.

## NeuroScan team-stated authentication principles

The following are **TEAM-STATED** from the latest G7.1 specification and are the current planning input:

### Admin Portal

- Admin uses custom, backend-managed authentication rather than an external Enterprise IdP.
- Backend validates credentials and issues/validates tokens.
- Frontend will eventually hold the access token in application memory and send it with an Authorization Bearer header.
- Backend sets the refresh token in an HttpOnly cookie and owns refresh-token validation, rotation, revocation, and expiry.
- Frontend refresh orchestration is deferred until the official contracts are confirmed.

### E-Service

- E-Service uses Singpass through Backend orchestration.
- Its browser-facing token/session transport is not confirmed.
- E-Service must not automatically reuse the Admin authentication implementation.

### Shared principles

- Frontend must not persist access tokens, refresh tokens, or session IDs in localStorage or sessionStorage.
- Frontend must not implement OAuth exchange, token refresh, or provider flows in G7.1.
- Backend performs authorization checks; frontend protected routes are UX boundaries, not security boundaries.

These statements must be confirmed against the official NeuroScan Backend before implementation.

## Frontend findings

Evidence: `packages/api-client/src/index.ts`, `packages/api-client/src/api-error.ts`, `apps/admin-portal/src/app/api.ts`, `apps/e-service/src/app/api.ts`, and both app `vite.config.ts` files.

- **CONFIRMED:** Both portals create the shared Axios client with `baseURL: import.meta.env.VITE_API_BASE_URL ?? "/"`.
- **CONFIRMED:** `@neuroscan/api-client` defaults `withCredentials` to `false`, has no auth interceptor, and currently normalizes Axios failures to `ApiError` by status/kind without preserving server response `message` or `errors`.
- **CONFIRMED:** Both dev servers use ports 5173 and 5174. Neither current Vite config declares a development proxy.
- **CONFIRMED:** No `AuthProvider`, session hook, auth adapter, token storage, or protected-route auth boundary was found in either portal.
- **UNKNOWN:** The official NeuroScan Backend development URL, API prefix, proxy target, callback paths, and credential requirements are not defined in the frontend source.
- **PROPOSED:** Keep the UI package auth-agnostic. Put shared response/error/session types and transport helpers in `@neuroscan/api-client`; keep Admin and E-Service provider adapters and protected routing in their respective apps.

## Security and transport questions requiring official confirmation

- **UNKNOWN:** Whether Admin access-token requests and refresh-cookie requests are same-origin through a reverse proxy or cross-origin with credentialed requests.
- **UNKNOWN:** Which frontend origins are allowed in development, test, and production.
- **UNKNOWN:** The CSRF strategy for cookie-authenticated state-changing requests. HttpOnly alone is not a CSRF strategy.
- **UNKNOWN:** Whether Admin and E-Service share a session cookie or require portal-isolated cookies.
- **UNKNOWN:** Session fixation protections, provider state/nonce validation, callback replay protection, and session rotation after authentication.
- **UNKNOWN:** Whether logout invalidates only the browser session, provider session, refresh material, active access material, or some combination.

## Evidence boundary

### Applicable evidence reviewed

- `packages/api-client/src/index.ts`
- `packages/api-client/src/api-error.ts`
- `apps/admin-portal/src/app/api.ts`
- `apps/e-service/src/app/api.ts`
- `apps/admin-portal/vite.config.ts`
- `apps/e-service/vite.config.ts`
- `docs/ui/01_CSS_STRATEGY.md`
- `docs/ui/02_UI_LIBRARY_ARCHITECTURE.md`
- `docs/ui/03_AGENT_BACKLOG.md`
- G7 team-provided specification

### Explicitly excluded evidence

All files under `BackEnd/` in this repository, including its README, API source, tests, and launch settings. That project is a personal learning project and is not the official NeuroScan Backend.
