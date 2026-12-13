# Admin Access-Token Lifecycle

## Contract status

The transport direction is **TEAM-STATED**: an in-memory Admin access token is sent as a Bearer header, while the Backend-managed refresh token is held in an HttpOnly cookie. Endpoint methods, payloads, response DTOs, expiry values, cookie attributes, and refresh semantics are **UNKNOWN** until the official Backend team confirms them.

## Normal authenticated request

**PROPOSED sequence:**

1. The Admin transport boundary reads the current in-memory access token.
2. If present, it creates the request with an Authorization Bearer header.
3. The request proceeds through the existing API client without changing the generic response interceptor.
4. The Axios transport response remains unchanged globally. The owning
   feature API service types it as `ApiResponse<T>` and calls the shared
   `unwrap(response.data, response.status)` helper before returning DTO data.

Requests without a token remain possible for public operations. The transport must not invent a login redirect for every missing token.

## 401 and refresh sequence

**PROPOSED, conditional on the official Backend contract:**

1. An authenticated request receives HTTP 401.
2. The Admin auth boundary checks that the request is refresh-eligible and is not the login, refresh, logout, or public-session operation itself.
3. It enters the refresh single-flight coordinator.
4. The coordinator makes the approved refresh request; the browser supplies the HttpOnly cookie according to the confirmed credential and origin policy.
5. If Backend returns a valid new access token, the coordinator updates the in-memory store.
6. The original request may be retried at most once, with the new token, only when replay is safe or explicitly approved.
7. If refresh fails, the store is cleared and the auth boundary receives a session-expired result. The original request is not retried again.

The HTTP status remains authoritative. A response envelope's `isSuccess` flag must not independently trigger refresh.

## Retry and replay policy

**PROPOSED safeguards:**

- Mark a request as already retried using request-local metadata; never retry the same request more than once.
- Never refresh in response to 403. A 403 is an authorization result, not proof that the access token expired.
- Exclude login, refresh, logout, and provider/callback operations from automatic refresh.
- Default non-idempotent requests such as POST, PATCH, and DELETE to no automatic replay unless the operation explicitly declares replay safety and the Backend contract supports it.
- Do not replay uploads, streams, consumed request bodies, or other non-reconstructible requests.
- Preserve the original request error if refresh is unavailable or fails.
- Do not turn network or timeout errors into invalid-credential states.

## Single-flight concurrency

Only one refresh operation may be active per Admin application instance:

```text
request A receives 401 ─┐
request B receives 401 ─┼─> await shared refresh promise ─> update token ─> eligible retry
request C receives 401 ─┘
```

The first eligible request creates the shared promise. Later eligible requests await it rather than starting duplicate refresh calls. The promise is cleared after success or failure. Each original request still has its own one-retry guard.

## Logout race protection

**PROPOSED:** maintain an internal auth generation/epoch in the Admin auth module.

- Logout increments the generation and clears the token store.
- A refresh captures the generation at start.
- A refresh result is applied only if its generation still matches and the auth boundary has not logged out.
- A stale refresh result is discarded rather than restoring authentication after logout.
- In-flight user queries are cancelled or invalidated according to the approved TanStack Query policy.

The generation is an in-memory coordination value, not a persisted session identifier.

## Browser reload

After a reload, no access token exists in memory. The app enters `initializing` and calls the official restoration operation once that contract exists. The design must not assume that a refresh cookie alone is sufficient, because the endpoint, response, CSRF policy, and current-user contract are still **UNKNOWN**.

If restoration succeeds, the new access token is stored in memory and user state becomes authenticated. If the Backend says no session exists, state becomes unauthenticated. A network/timeout failure becomes a temporary verification failure with retry, not invalid credentials.

## Failure outcomes

| Situation | Proposed result |
| --- | --- |
| Login rejects credentials | Stay unauthenticated; show only a suitable Backend message or safe fallback. |
| Access request returns 401 and refresh succeeds | Update memory and retry once if replay-safe. |
| Access request returns 401 and refresh fails | Clear memory; publish session-expired state; do not loop. |
| Access request returns 403 | Stay authenticated if session state is otherwise valid; show Forbidden UX. |
| Refresh times out or network fails | Do not claim invalid credentials; expose temporary verification failure or approved recovery state. |
| Logout occurs during refresh | Invalidate the refresh result using the auth generation. |
