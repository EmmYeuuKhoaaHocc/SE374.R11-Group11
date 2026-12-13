# Decision Register — NeuroScan Frontend

**Recorded from project discussion and agent reports as of 2026-10-11.** This is not proof of live source or backend behavior. Re-check source and re-approve changed contracts.

| Decision | Status | Notes / verification |
|---|---|---|
| Separate Admin Portal and E-Service SPAs | TEAM-DECIDED | Independent feature routing and shells; shared UI/API packages |
| React 19, Vite 8, React Router 7, TanStack Query 5, npm Workspaces | REPORTED IMPLEMENTED | Verify actual package lock and source |
| CSS Modules + `--ns-*` tokens, no second styling system | TEAM-DECIDED | `@neuroscan/ui` |
| 20 shared UI primitives, including controlled DataTable | REPORTED IMPLEMENTED | Public `packages/ui/src/index.ts` is authoritative |
| Page-based DataTable pagination/sort through parent callbacks | TEAM-DECIDED | FE feature owns query state, BE sorts/pages records |
| `ApiResponse<T>` envelope with BE-owned user-facing messages | TEAM-STATED | Confirm behavior of errors, downloads, 204 per endpoint |
| Page and cursor metadata response shape | TEAM-STATED TARGET | `items` + `metadata`; confirm request param semantics |
| Admin custom auth: FE in-memory access token, Bearer header | TEAM-STATED | Backend endpoints and lifecycle UNKNOWN |
| Admin refresh token stored in backend-set HttpOnly cookie | TEAM-STATED | Cookie/security/CSRF policies UNKNOWN |
| E-Service Singpass through Backend | TEAM-STATED | Browser auth transport UNKNOWN; do not copy Admin flow |
| Development Vite `/api` proxy | PROPOSED/INTENDED | Actual BE target/path/redirects UNKNOWN |
| Reference Records + MSW demo is not business data | REPORTED IMPLEMENTED | Verify dev-only and production exclusion in CI/release checks |
| Authentication implementation | DEFERRED | Await official NeuroScan Backend contract |

## Open decision handling

Each agent must add feature-specific unknowns to its preflight; architecture owner updates the register only after explicit team/human approval. Do not treat this register as a substitute for source-level verification. The personal sibling `BackEnd/` has no evidentiary value for official NeuroScan decisions.
