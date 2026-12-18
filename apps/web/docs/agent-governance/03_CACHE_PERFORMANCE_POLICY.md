# Cache & Performance Preflight Policy

## 1. Separate types of state

| Kind | Examples | Default owner |
|---|---|---|
| Remote server state | API list/detail, permissions fetched from BE | TanStack Query, feature query hooks |
| UI state | menu open, selected tab, selected row | Local component or appropriate app owner |
| Form draft | input values, unsaved changes | Form component/state library only if approved |
| Authentication credentials | Admin in-memory access token, refresh cookie | Admin auth boundary and browser/BE; no TanStack Query token cache |

**Do not** copy query results into local state without a demonstrated editing/derived-state need. Use existing app `QueryClient`—no feature-created global QueryClient.

## 2. Mandatory per-query cache contract

For each new `useQuery`/invalidation, answer:

```text
Query name and owner:
Source/API contract confidence: SOURCE-VERIFIED / TEAM-STATED / PROPOSED / UNKNOWN
Key, including all inputs (page/pageSize/sort/filter/account scope):
Stale time and why (or inherit app default):
Cache retention / gcTime and why (or inherit app default):
Persistence: none by default; explicit review required otherwise
Sensitive or identity-scoped? How is it isolated/cleared on logout/account switch?
Invalidated by which create/update/delete actions?:
Refetch triggers and error/retry strategy?:
Cancellation and race behavior?:
```

Existing app configuration was reported with `staleTime: 60_000`, `gcTime: 300_000`, `refetchOnWindowFocus: false`, one retry only for classified retryable errors, and `mutation.retry: false`. **Verify the current source** (`apps/*/src/app/query-client.ts`); do not assume defaults from documentation alone.

## 3. Decision examples (not universal rules)

| Data | Default approach | Pitfall |
|---|---|---|
| Paginated list | Cache page results by all parameters; controlled page/sort/filter; short enough stale time | Missing page/filters from key shows wrong records |
| Stable detail/reference data | Cache with appropriate stale time; invalidate after update | Keeping stale data after mutation |
| Volatile balance/payment status | Prefer prompt revalidation, modest/no stale window as appropriate to BE policy | Treating cached balance as authoritative for payment |
| Account-scoped/permission-sensitive data | Cache only within authenticated identity scope; clear or partition on user/account changes | Cross-user data leakage |
| Static UI options | Local constants if truly static; query-cache when remote | Network fetch per render |
| Form input/draft | Local form state; no server-state cache | Query caching unsubmitted user inputs |
| Create/update/delete | Mutation; no retry by default; invalidate affected keys | Duplicate non-idempotent writes |
| Admin access token | Memory-only auth store as planned (not yet implemented) | localStorage or logging tokens |

No persistent storage of sensitive query data without review. Remote query caches are not a security/authorization boundary; BE still enforces authorization.

## 4. Pagination, sorting and error responsibilities

- `DataTable<T>` renders **only the supplied rows**. No hidden client slicing/sort/fetch.
- Feature keeps `page`, `pageSize`, `sort`, filters; full state appears in query key. Reset page to 1 after sort, filter, search, or pageSize changes.
- BE or explicitly dev-only MSW mock handles pagination and sorting. Actual NeuroScan endpoints and query params remain UNKNOWN until confirmed.
- Use suitable backend-owned `ApiResponse.message` for user-facing business feedback; safe generic fallbacks for network/timeout or malformed responses. No unconditional global toast.
- Prefer cancellation (`AbortSignal`) when supported; distinguish failed request from expired auth, don't invent global 401 logic.

## 5. Performance decision tree

1. **Is there a real symptom or a strong scale constraint?** Record repro, row count, bundle size, interaction latency, API rate, or profiler evidence. If not, default `NO OPTIMIZATION YET`.
2. **Can architecture already solve it?** Pagination instead of downloading everything, lazy feature routes, avoiding repeated fetch, query deduplication, correct keys, abort stale requests, local component boundaries.
3. **Will a change improve user experience measurably?** Identify metric and before/after method. Distinguish network, rendering, hydration (if any), and compute bottlenecks.
4. **What are correctness risks?** Stale balances, invisible optimistic failures, stale user-scoped cache, over-fetching, accessibility regressions.
5. Decide `NOW`, `LATER (with trigger)`, or `NO`, and explain.

Examples: debounce search when it demonstrably sends excessive requests; virtualization only if pagination does not sufficiently bound rendered rows; `useMemo`/`useCallback` for actual expensive computation or memoized-child stability, not ritual.

## 6. Performance and cache acceptance

A new query PR must include one or more tests for key changes, cache invalidation, and error/empty behavior where relevant. A performance PR should contain measurements or an explicit high-confidence architectural justification. Respect current test worker constraints; don't inflate global timeouts to hide resource contention.
