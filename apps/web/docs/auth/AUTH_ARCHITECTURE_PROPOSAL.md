# NeuroScan Authentication Architecture Proposal

## Decision status

This is a **PROPOSED** frontend architecture for review. It does not authorize runtime authentication work. No official NeuroScan Backend implementation was available for comparison. The personal `BackEnd/` learning project is explicitly excluded and must not be used to resolve this design.

## Recommended boundary

For Admin, use the team-stated boundary of an in-memory access token sent as an Authorization Bearer header, with the refresh token held and transmitted by the browser in an HttpOnly cookie. This is a future integration boundary only; G7.1 does not implement token storage, header injection, or refresh orchestration.

For E-Service, keep a separate Singpass adapter boundary. Its browser-facing token/session transport remains **UNKNOWN** and must not be inferred from Admin.

Both portals must avoid localStorage/sessionStorage for access tokens, refresh tokens, or session identifiers. The official Backend must confirm the transport and lifecycle contracts before G7.2/G7.3.

Ownership:

| Concern | Owner |
| --- | --- |
| Response types, Axios transport/error metadata | `@neuroscan/api-client` |
| Admin custom-auth start/login/session adapter/protected routes | Admin Portal |
| Singpass start/callback/session adapter/protected routes | E-Service |
| Session issuance, cookie security, provider exchange, authorization | Backend |
| Presentational controls and feedback | `@neuroscan/ui` |

The shared UI package must remain unaware of sessions, providers, endpoints, roles, and permissions.

## Shared session model

**PROPOSED** shared types in the API/session layer:

```typescript
type SessionUser = {
  id: string;
  email: string;
  // Add display name, roles, or permissions only after Backend confirms them.
};

type SessionState =
  | { status: "pending" }
  | { status: "authenticated"; user: SessionUser }
  | { status: "unauthenticated" }
  | { status: "unavailable"; error: unknown };
```

The `unavailable` state is important: a temporary network failure while restoring a session is not proof that the user is unauthenticated. The application may offer retry or a bounded recovery path rather than immediately redirecting to login.

## Session restoration and provider boundary

After the Backend session contract is approved:

1. Each portal owns a small authentication adapter that knows its provider-specific entry flow.
2. A portal-level `AuthProvider` or equivalent session boundary uses a TanStack Query query for the official current-session endpoint once that endpoint is confirmed.
3. The query distinguishes pending, authenticated, unauthenticated, and temporary failure states.
4. `useSession()` exposes the state and explicit `refreshSession()`/`logout()` operations; it does not expose raw tokens.
5. Query keys are shared only for session data. Feature data remains owned by feature modules.
6. Logout calls the confirmed endpoint, clears the session query, invalidates or removes user-scoped queries, and returns the UI to an unauthenticated state.

Do not implement frontend token refresh. If the official Backend requires a non-cookie browser contract, the architecture review must explicitly approve the transport and safe memory-only lifecycle; it must not silently become browser storage.

## Protected routing and HTTP failures

- Protected route boundaries belong to each portal router, not to `@neuroscan/ui` or a global Axios interceptor.
- A pending session should render an auth-loading boundary rather than the unauthenticated screen.
- An unauthenticated state may render a provider login entry or navigate to a safe, validated return location.
- A 401 from a protected request should trigger a coordinated session revalidation path, not an unconditional redirect. Public endpoints and login/callback requests must be excluded to avoid loops.
- A 403 is an authorization result. Render a Forbidden state appropriate to the portal; do not treat it as a login failure.
- Network/timeout failures during session restoration should retain a recoverable error state and must not be converted to 401 semantics.
- Return URLs must be same-origin, allowlisted, or reduced to a known internal route. Never navigate to an arbitrary URL supplied by a query string or provider response.

## Browser and cookie security

The Admin refresh-cookie attributes are **UNKNOWN**. The team-stated design requires an HttpOnly refresh cookie, but the official Backend team must confirm its name, Domain, Path, Secure, SameSite, lifetime, rotation, and invalidation behavior. E-Service cookie/session transport is also **UNKNOWN**.

Before adopting the Admin refresh-cookie transport or any E-Service cookie-backed transport, Backend must define:

- cookie name and whether Admin and E-Service share or isolate it;
- Domain and Path policy for the deployed topology;
- exact expiry, idle timeout, absolute timeout, and rotation behavior;
- CSRF protection for state-changing requests;
- allowed origins and whether requests are same-origin or cross-origin;
- logout invalidation semantics for active sessions/access tokens;
- provider state/nonce and callback validation;
- session rotation/fixation protections after authentication.

Ports do not isolate browser cookies. If both portals run on `localhost`, cookie naming/path/domain and backend routing must be designed so one portal cannot accidentally reuse the other portal's session. A shared cookie may be intentional, but it requires an explicit ownership decision.

## Development proxy proposal

**PROPOSED:** keep application calls relative (`/api/...`) and add a Vite proxy only after the official Backend team confirms the development target. Neither app currently configures a proxy.

The implementation checklist is:

- confirm HTTPS certificate trust and the selected target port;
- proxy `/api` without rewriting unless Backend confirms a rewrite;
- verify HTTPS redirects and `Secure` cookies through the proxy;
- verify callback URLs and provider redirects;
- verify Admin and E-Service cookie isolation/coexistence;
- decide whether Axios `withCredentials` is required for same-origin versus cross-origin requests;
- use a production reverse proxy/API gateway rather than Vite configuration.

No Vite config is changed in G7.0.
