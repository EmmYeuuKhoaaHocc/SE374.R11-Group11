# Engineering Decision Rules (v1)

## Why this exists

Agents can write correct code that is wrong for the team's architecture. This policy moves the important decisions **before implementation** and makes exceptions visible.

## Decision gates

| Gate | Question | Required outcome |
|---|---|---|
| G-01 Scope | Which portal, feature, owner, and editable file paths? | Explicit allowed write paths; other files readonly |
| G-02 Discover | Does an export/component/hook/API/test already exist? | Search evidence, reuse choice, no duplicate by default |
| G-03 Contracts | Which fields/endpoints/permissions are verified vs proposed? | Cite source locations; UNKNOWN means don't fabricate |
| G-04 Cache | Is this server state, app state, or form state? | Query key, stale time, invalidation, sensitivity, failure policy |
| G-05 Performance | Is there an observed or credible performance problem? | Baseline/proxy metric, benefit, cost and decision: NOW / LATER / NO |
| G-06 Ownership | Could another agent be changing a shared file? | Isolated ownership or handoff/approval |
| G-07 Quality | What tests prove behavior/accessibility/security? | Focused tests and regression commands, no imagined PASS |
| G-08 Accessibility/i18n | Does UI expose semantic structure, accessible states, translated copy, semantic tests, and the backend locale contract? | Complete accessibility/i18n preflight or `BLOCKED / ASK` |

## Agent decision classifications

- **REUSE:** use `@neuroscan/ui` or an existing hook/helper/API; prefer composition over copying.
- **FEATURE-LOCAL:** the behavior is specific to one business feature and has a clear owner; may use existing primitives.
- **PROPOSE COMMON:** stable generic need across features, but needs architecture/UI owner review before changing `@neuroscan/ui`.
- **BLOCKED / ASK:** unknown endpoint, auth, permission, financial rules, sensitive data handling, conflicting instruction or file ownership.
- **APPROVED CHANGE:** record the decision/approver in task handoff, then implement only the approved delta.

## Facts vs assumptions

Every externally-derived claim must be tagged where it matters:

- `SOURCE-VERIFIED`: inspected in the **actual** checked-out frontend code (include file/export/test).
- `TEAM-STATED`: conveyed by project team, not yet verified against live backend.
- `PROPOSED`: design suggestion, not a contract.
- `UNKNOWN`: unresolved, ask before implementing behavior that depends on it.

The local sibling `BackEnd/` is an unrelated learning project and must not be used as the NeuroScan BE source of truth.

## High-risk STOP triggers

STOP for approval when: adding or changing a shared UI public API, dependency, root index, tokens, test config, lockfile, router foundation, auth/client interceptor, backend DTO interpretation, cookie/CSRF behavior, data visibility/permissions, or production mock activation. Also STOP when new UI bypasses the project i18n path, a new `data-testid` has no documented semantic-locator exception, or a custom interaction has no complete keyboard/focus/accessible-state contract.

Proposals are encouraged. **Unapproved implementation is not.** If blocked, complete only safe planning, tests, or local scaffolding explicitly permitted by the task.

## Avoid hallucinated verification

Before coding, run repository searches (`rg`/`git grep`) and read the exports and types. Before claiming success, show the exact test/build command and observed output. If browser access is unavailable, write `NOT TESTED (browser unavailable)`.

## Performance rule

No reflexive `useMemo`, `useCallback`, virtualization, global cache, preload, debounce, or optimistic mutation. Add only for a concrete issue or a justified use case; measure or state a verifiable reason. Follow `03_CACHE_PERFORMANCE_POLICY.md`.

## Accessibility and localization gate

Every UI change must pass all of the following before handoff:

- controls and landmarks use native semantics where possible;
- accessible names, labels, descriptions, and interactive states are exposed correctly;
- user-facing copy, accessible names, errors, and statuses use i18n keys;
- tests can locate the changed behavior by role/name/label before considering a test ID;
- keyboard and focus behavior is covered for the interaction pattern;
- loading, error, empty, and validation announcements use appropriate semantics;
- backend requests send the current locale through `Accept-Language` when the endpoint contract supports localized messages;
- localized query/cache data cannot be incorrectly shared across locales.

## Example of a good brief preflight

```text
Task: Admin Fee list (UI shell only)
Existing UI: @neuroscan/ui DataTable, TextField, Select, ConfirmDialog (verified exports)
Data contract: UNKNOWN — fee endpoint not finalized; cannot implement real API call
Cache: proposed list query key ["fees", {page, pageSize, sort, filters}]; sensitive in-memory only; invalidate after mutation
Performance: no virtualization initially; server pagination already bounds rows
Ownership: apps/admin-portal/src/features/fees/**; shared UI untouched
Questions: exact backend pagination params, error/permission contract
Decision: BLOCKED for real endpoint; can build isolated feature UI with explicitly dev-only mocks if approved
```
