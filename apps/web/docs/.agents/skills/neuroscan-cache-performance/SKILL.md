---
name: neuroscan-cache-performance
description: Use before building new TanStack Query hooks, API list/detail data flows, pagination/sorting/filtering, cache invalidation or performance optimizations for NeuroScan frontend features.
---

# NeuroScan Cache & Performance Skill

1. Read `docs/agent-governance/03_CACHE_PERFORMANCE_POLICY.md`; inspect real `apps/<portal>/src/app/query-client.ts` and existing feature query keys/hooks.
2. Classify each new state as remote server, local UI, form draft or auth credential; never place access tokens in TanStack Query or browser storage.
3. For each remote query specify a stable serializable key including relevant page/pageSize/sort/filters and identity/account context. Do not leak sensitive data via persisted cache.
4. State `staleTime`, `gcTime`, background refetch/retry, mutation invalidation, cancellation, and logout/account-switch cleanup. Justify overrides of existing defaults.
5. For `DataTable`, pagination/sorting/filtering belongs in Backend or explicit development mock; DataTable only renders supplied rows and emits callbacks. Reset page on filter/sort/pageSize changes.
6. Distinguish backend business messages from frontend-safe transport error fallbacks; do not automatically toast all responses.
7. Record expected scale/bottleneck and decide optimize NOW/LATER/NO. Prefer measured or architectural fixes before `useMemo`, `useCallback`, virtualization or new caching layers.
8. Add tests for key changes, invalidation, loading/error and stale request behavior where relevant. If backend contract is UNKNOWN, stop before real endpoint code.

Write the cache and performance sections of the feature preflight, even if conclusion is **no caching** or **no optimization necessary**.
