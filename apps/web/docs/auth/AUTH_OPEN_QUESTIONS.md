# NeuroScan Authentication Open Questions

These questions block implementation beyond the G7.0 audit. They are intentionally explicit so the Backend and product owners can approve a stable contract.

## P0 — contract blockers

1. **Admin login contract:** What are the official custom-auth login endpoint, payload, response DTO, and failure responses?
2. **Admin token contract:** What are the access-token claims, expiry, refresh endpoint/response, logout endpoint, rotation/revocation behavior, and current-user endpoint?
3. **E-Service provider endpoints:** What are the official Singpass start, callback, failure, logout, and current-session endpoints, and who owns each callback?
4. **Redirect URLs:** Which development, test, and production callback and post-login URLs are allowlisted for each portal? How is the post-login return URL validated?
5. **Cookie ownership:** What are the Admin refresh-cookie name and attributes? Does E-Service use a cookie, share it, or use a separate transport? How are two localhost ports expected to coexist?
6. **CSRF:** What is the approved CSRF strategy for cookie-authenticated state-changing requests: same-site/origin validation, anti-forgery token, or another mechanism? Which endpoints are protected?
7. **CORS:** What frontend origins are allowed in development and production? Is the intended topology same-origin through a reverse proxy, or cross-origin with credentialed requests?
8. **Admin reload restoration:** After a browser reload, which official endpoint restores the Admin session and how does the frontend obtain a replacement in-memory access token?

## P1 — response and authorization contract

9. **Envelope adoption:** Is `ApiResponse<T>` required for all future JSON endpoints, including auth and RBAC, or only new application endpoints?
10. **Errors:** Will official NeuroScan errors use the envelope, RFC ProblemDetails, or a documented combination? What are the exact fields for `message`, `errors`, error codes, and field-level validation?
11. **Envelope edge cases:** Can HTTP 2xx contain `isSuccess: false`? Is `data: null` valid on successful operations? Are `timestamp` values mandatory ISO 8601 UTC strings?
12. **Special responses:** Which endpoints return 204, redirects, downloads, or streams, and what should the shared client do with each?
13. **401/403 body:** What exact response and content type should clients expect for unauthenticated and forbidden requests?
14. **Current-user authorization:** Where do roles and permissions come from? Will the current-session response include them, will there be a dedicated endpoint, or should the frontend never fetch them directly?
15. **Logout invalidation:** What official Admin token/session and E-Service provider state does logout invalidate? What should the frontend expect from concurrent requests after logout?

## P1 — security and operational details

16. **Cookie attributes:** What are the Admin refresh-cookie Domain, Path, SameSite, Secure, Max-Age/Expires, and expiry/rotation values? What cookie or transport does E-Service use?
17. **Provider security:** How are state, nonce, PKCE (if applicable), callback replay, session fixation, and provider logout handled?
18. **Rate limiting:** Are provider start, callback, login, refresh, and logout independently rate-limited? What client-visible response should be used for rate-limit failures?
19. **Sensitive data:** Are there any user fields beyond the approved session DTO that the frontend is allowed to display? Confirm that provider tokens/assertions and session material must never be logged.

## P2 — development and verification

20. **Backend URL:** What official NeuroScan development URL should the Vite proxy target? Is HTTPS required and is the development certificate trusted on all supported machines?
21. **Proxy path:** Should `/api` be forwarded unchanged? Are provider callbacks under `/api` or under a separate path?
22. **Automated test environment:** What Backend environment is available for browser-level auth verification, and how are provider flows mocked in CI?
23. **Contract source of truth:** Which Backend OpenAPI/contract artifact should be generated and versioned for frontend consumption?
24. **Pagination reference source:** Please confirm that the implemented UniCore pagination structures are the intended NeuroScan target and identify the live endpoints that will use them.

Until P0 questions are answered, no frontend auth flow, token handling, session provider, or protected-route behavior should be implemented.
