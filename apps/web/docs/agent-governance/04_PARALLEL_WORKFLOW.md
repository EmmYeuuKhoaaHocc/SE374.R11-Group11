# Parallel Agent Workflow & Conflict Prevention

## Roles

- **Feature owner:** one portal + one feature directory; owns its manifest, page, API adapters, query hooks, local components/tests.
- **Shared UI integrator:** `packages/ui/src/index.ts`, shared tokens, new UI dependency approvals, package metadata.
- **Platform/API integrator:** `packages/api-client`, app router/providers/auth foundation, root scripts, config, lockfile.
- **QA/reviewer:** reviews actual diff, test logs, API contract confidence, behavior and security assumptions.

Use explicit task IDs and scope. No two agents own the same editable paths simultaneously. If unavoidable, serialize work: agent A proposes, integration owner applies after merge.

## Execution protocol

1. **Task briefing:** portal, business goal, exact paths allowed/forbidden, current branch and baseline commit, dependencies.
2. **Preflight (READ ONLY):** scan source, propose reuse/cache/performance/unknowns; return a preflight report.
3. **Owner decision:** approve scope; reject duplicate components; resolve critical unknowns; optionally permit mock-only demo.
4. **Implement in isolated worktree/branch:** changes limited to assigned files; no sweeping formatting or config edits.
5. **Test evidence:** focused tests → relevant workspace tests → root quality gates when available.
6. **Handoff:** diff summary, contracts assumed, changed files, tests run, risks and integration requests.
7. **Integrator merge:** shared exports, package dependencies, lockfile, tokens/CI are changed once; rerun complete checks.

## Never do silently

- `npm install` or lockfile changes from concurrent feature agents.
- Edits to public package exports, `feature-registry.ts`, shared router, auth provider or interceptors without ownership.
- Importing implementation from another feature, duplicating existing `@neuroscan/ui` primitives.
- Assuming the personal `BackEnd/` is the NeuroScan backend.
- Claiming `npm run test` passed without reading command output.
- Checking in dev-only mocks or sample routes as reachable production behavior.

## Worktree suggestion

From this repository's Git root, create separate branches/worktrees for
different feature owners using a consistent local convention; ensure changes
are rebased/merged after integration review. Avoid nested Git repositories.

Example ownership matrix:

| Task | Allowed write paths | Shared changes |
|---|---|---|
| Admin feature A | `apps/admin-portal/src/features/feature-a/**` | Must request |
| E-Service feature B | `apps/e-service/src/features/feature-b/**` | Must request |
| UI component proposal | `docs/agent-governance/proposals/**` | No package edit until approved |
| Integration owner | Approved `packages/**`, root files and config | Serializes merges |

## Merge/PR checklist

- Preflight attached (reuse, cache, perf, unknowns)
- No cross-feature imports or private deep imports
- Shared component changes approved and reviewed
- No unofficial BE endpoint/DTO assumptions or prod mocks
- Tests executed and command outputs included
- CSS Module and `--ns-*` token conventions followed
- Query keys + invalidation + identity cache isolation verified
- Accessibility and loading/error/empty cases tested
- Lockfile and build/test failures explained

## CI is required to enforce hard rules

Documentation can be ignored by agents. Ask the integration/CI owner to add
or validate: ESLint boundaries (`no-restricted-imports` where appropriate),
forbidden deep imports, CODEOWNERS (if repo host supports), required
per-workspace tests, production-mock exclusion tests, PR checklist, and
protected branch checks. Human review remains required for unknown
business/backend contracts.
