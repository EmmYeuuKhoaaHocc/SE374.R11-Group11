# Admin Authentication Backend Checklist

This checklist separates the current project direction from contracts that must be supplied by the official NeuroScan Backend team. The personal `BackEnd/` directory is not evidence and must not be used to answer these questions.

## Team-stated direction

- **TEAM-STATED:** Admin uses custom Backend-managed authentication.
- **TEAM-STATED:** Frontend receives an access token and keeps it in application memory.
- **TEAM-STATED:** Authenticated Admin requests use an Authorization Bearer header.
- **TEAM-STATED:** Backend manages the refresh token in an HttpOnly cookie.
- **TEAM-STATED:** Backend owns token validation, expiration, rotation, and revocation.
- **TEAM-STATED:** E-Service Singpass is separate from this Admin design.

## P0 contract questions

### Login and current user

- **UNKNOWN:** Login endpoint URL, HTTP method, request DTO, content type, and validation behavior.
- **UNKNOWN:** Login success DTO, access-token field name/type, user DTO, and envelope usage.
- **UNKNOWN:** Login failure status, error code, `message`, and `errors` shape.
- **UNKNOWN:** Current-user endpoint, method, request requirements, and response DTO.
- **UNKNOWN:** Whether current-user restoration returns a new access token or only user/session information.

### Refresh and logout

- **UNKNOWN:** Refresh endpoint URL, method, request requirements, and response DTO.
- **UNKNOWN:** Whether refresh requests require explicit credentials configuration from the browser.
- **UNKNOWN:** Access-token expiry and refresh-token expiry/idle policies.
- **UNKNOWN:** Refresh-token rotation, reuse detection, replay handling, and revocation behavior.
- **UNKNOWN:** Logout endpoint, method, response, cookie-clearing behavior, and access-token invalidation.
- **UNKNOWN:** Whether a refresh result remains valid after a concurrent logout.

### Cookie and browser security

- **UNKNOWN:** Refresh-cookie name, Domain, Path, Secure, SameSite, Max-Age/Expires, and partitioning policy.
- **UNKNOWN:** CSRF protection for refresh, logout, and other cookie-authenticated state-changing operations.
- **UNKNOWN:** Allowed origins, CORS behavior, and whether development uses same-origin proxying.
- **UNKNOWN:** HTTPS and certificate requirements in development and production.
- **UNKNOWN:** Multi-tab behavior, logout propagation, and whether a new tab may restore a session.

### Authorization and errors

- **UNKNOWN:** Roles/permissions DTO and whether authorization data is in the current-user response or a separate contract.
- **UNKNOWN:** Whether authentication errors use `ApiResponse<T>` and how `statusCode`, `message`, and `errors` are populated.
- **UNKNOWN:** Whether HTTP 401 and 403 use the same envelope and content type.
- **UNKNOWN:** Which Backend messages are safe for direct user display.

## Required approval before G7.3

G7.3 must not implement login, refresh, logout, bearer injection, or protected routes until the Backend team supplies the P0 contracts and the architecture owner approves:

1. exact login/refresh/logout/current-user operations;
2. DTOs and error envelope behavior;
3. token expiry and rotation rules;
4. refresh-cookie security and CSRF strategy;
5. reload, multi-tab, and logout-race behavior;
6. roles/permissions and 401/403 semantics.
