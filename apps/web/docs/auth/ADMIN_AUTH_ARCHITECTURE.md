# Admin Portal Authentication Architecture

## Status and evidence labels

This is the G7.2 design checkpoint. It proposes boundaries and lifecycle behavior; it does not implement authentication runtime code.

- **TEAM-STATED** — supplied by the official NeuroScan project specification/team, not verified against live Backend source.
- **PROPOSED** — frontend design recommended for implementation after approval.
- **UNKNOWN** — requires confirmation from the official NeuroScan Backend team.
- **CONFIRMED** — verified in the Frontend repository only. The personal `BackEnd/` directory is excluded evidence.

## Team-stated Admin architecture

The official project direction is **TEAM-STATED**:

- Admin uses custom Backend-managed authentication, not an external Enterprise IdP.
- Backend validates credentials and issues/validates tokens.
- The frontend receives an access token and keeps it in application memory.
- Admin API requests use `Authorization: Bearer <access-token>`.
- Backend sets and manages the refresh token in an HttpOnly cookie.
- Backend owns refresh-token validation, expiration, rotation, and revocation.
- Frontend will eventually orchestrate refresh and update the in-memory access token.
- E-Service Singpass authentication is a separate workstream and must not reuse the Admin implementation automatically.

The login/refresh endpoints, request and response DTOs, exact token claims, expiry values, cookie attributes, current-user DTO, logout contract, and restoration behavior remain **UNKNOWN**.

## Proposed ownership

| Concern | Proposed owner |
| --- | --- |
| Access-token memory store | Admin Portal application auth module |
| Login/refresh/logout/current-user adapter | Admin Portal application auth module |
| Bearer header attachment | Admin Portal opt-in transport boundary; not generic UI code |
| Refresh single-flight coordination | Admin Portal auth module |
| Session state and restoration query | Admin Portal auth boundary using TanStack Query |
| Protected route UX | Admin Portal router boundary |
| HTTP status and generic transport errors | `@neuroscan/api-client` |
| Business messages and validation details | Backend response plus feature-owned UI handling |
| Token issuance, validation, rotation, revocation, cookie security | Official NeuroScan Backend |
| Presentational controls | `@neuroscan/ui`, with no auth knowledge |

The shared API client should remain usable by public requests. Any authenticated transport extension should be explicit and opt-in rather than silently coupling Axios to React Context or global auth state.

## Proposed in-memory token store

The store should be an Admin Portal application-level module, for example a future private module under `apps/admin-portal/src/app/auth/`. It should not be placed in `@neuroscan/api-client` unless a later design proves a reusable, isolated transport abstraction is necessary.

```typescript
interface AdminAccessTokenStore {
  get(): string | null;
  set(token: string): void;
  clear(): void;
}
```

**PROPOSED constraints:**

- Backed only by a module variable or an equivalent in-memory object.
- No localStorage, sessionStorage, IndexedDB, URL parameter, cookie, or refresh-token field.
- `get`, `set`, and `clear` are the only token operations exposed to application auth code.
- Do not log token values or include them in errors, analytics, query keys, or React devtools state.
- The store may expose an internal change signal to the auth boundary, but it should not make the token a general application state value.
- The adapter should pass a store dependency to request orchestration rather than importing a React provider from the API client.

## Browser lifecycle

| Event | Expected behavior |
| --- | --- |
| Initial application startup | Store is empty; auth state is `initializing` while the approved restoration operation runs. |
| Successful login | Store receives the returned access token in memory; user/session state becomes authenticated. |
| Browser refresh or full reload | Memory is lost. The frontend must not pretend the user is authenticated; it enters restoration and uses only the official Backend contract. |
| New tab | New tab has its own empty memory store. Whether the refresh cookie permits restoration, and whether that is desirable, is **UNKNOWN**. |
| Tab close | Access token disappears with the page process. |
| Logout | Store is cleared before or as part of the logout boundary; stale refresh results must not repopulate it. |
| Access-token expiry | The auth boundary may attempt the approved refresh operation once through the coordinator; no frontend expiry policy is invented here. |

In-memory storage reduces persistence and accidental long-term exposure, but it does not eliminate XSS risk. Any script executing in the application origin may access the token while it exists.

## Proposed authentication service boundary

These are interface shapes only; they intentionally avoid real endpoint names and DTO field names:

```typescript
interface AdminAuthAdapter<TLoginRequest = unknown, TUser = unknown> {
  login(request: TLoginRequest): Promise<{ accessToken: string; user?: TUser }>;
  refresh(): Promise<{ accessToken: string; user?: TUser }>;
  logout(): Promise<void>;
  getCurrentUser(): Promise<TUser>;
}

interface AdminAuthState<TUser = unknown> {
  status: "initializing" | "authenticated" | "unauthenticated" | "verification-error";
  user?: TUser;
  error?: unknown;
}
```

The `accessToken` field above is a design placeholder for the **TEAM-STATED** login/refresh result; the official DTO shape is **UNKNOWN**. Concrete request types must be added only after Backend confirmation.

## Non-goals for G7.2

G7.2 does not implement login, logout, token storage, bearer injection, refresh coordination, React providers, protected routes, Singpass, Vite proxy configuration, or Backend endpoint adapters.
