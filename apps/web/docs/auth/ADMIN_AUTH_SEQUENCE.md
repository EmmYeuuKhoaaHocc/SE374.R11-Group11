# Admin Authentication Sequences

These diagrams are **PROPOSED** and use abstract operation names because official Backend endpoints and DTOs are still **UNKNOWN**.

## Startup and restoration

```mermaid
sequenceDiagram
    participant App as Admin App
    participant Auth as Auth Boundary
    participant Store as Memory Token Store
    participant API as Admin Auth Adapter
    participant Backend as NeuroScan Backend

    App->>Auth: start
    Auth->>Store: get()
    Store-->>Auth: null after reload
    Auth->>API: restore session (operation TBD)
    API->>Backend: official restoration request (TBD)
    alt restoration succeeds
        Backend-->>API: approved access token/user DTO (TBD)
        API-->>Auth: authenticated result
        Auth->>Store: set(access token)
    else no authenticated session
        Backend-->>API: unauthenticated result (TBD)
        API-->>Auth: unauthenticated
    else network or timeout
        API-->>Auth: temporary verification failure
    end
```

## Login

```mermaid
sequenceDiagram
    participant UI as Admin Login UI
    participant Adapter as Admin Auth Adapter
    participant Backend as NeuroScan Backend
    participant Browser as Browser Cookie Jar
    participant Store as Memory Token Store

    UI->>Adapter: login(request DTO TBD)
    Adapter->>Backend: custom login request (endpoint/payload TBD)
    Backend-->>Browser: Set-Cookie refresh token (attributes TBD)
    Backend-->>Adapter: access token/user DTO (response TBD)
    Adapter->>Store: set(access token)
    Adapter-->>UI: authenticated result
```

## Expired access token with concurrent requests

```mermaid
sequenceDiagram
    participant A as Request A
    participant B as Request B
    participant Coord as Refresh Coordinator
    participant Backend as NeuroScan Backend
    participant Store as Memory Token Store

    A->>Backend: request with access token
    B->>Backend: request with access token
    Backend-->>A: 401
    Backend-->>B: 401
    A->>Coord: request refresh
    B->>Coord: await existing refresh
    Coord->>Backend: refresh using HttpOnly cookie (endpoint TBD)
    Backend-->>Coord: new access token (response TBD)
    Coord->>Store: replace in-memory token
    Coord-->>A: refresh success
    Coord-->>B: refresh success
    A->>Backend: retry once if replay-safe
    B->>Backend: retry once if replay-safe
```

## Refresh failure and logout race

```mermaid
sequenceDiagram
    participant Request as Protected Request
    participant Coord as Refresh Coordinator
    participant Logout as Logout Operation
    participant Store as Memory Token Store
    participant Backend as NeuroScan Backend

    Request->>Coord: 401; start refresh generation 7
    Coord->>Backend: refresh request
    Logout->>Store: clear token
    Logout->>Coord: increment generation to 8
    Backend-->>Coord: refresh response for generation 7
    Coord->>Coord: discard stale result
    Coord-->>Request: refresh failed/session expired
```

## Design constraints

- No automatic refresh for 403, login, refresh, logout, or excluded public operations.
- One refresh attempt per eligible request and one shared refresh operation at a time.
- No replay of non-reconstructible or non-idempotent requests without explicit approval.
- No token values in logs, query keys, URLs, error messages, or persistent browser storage.
