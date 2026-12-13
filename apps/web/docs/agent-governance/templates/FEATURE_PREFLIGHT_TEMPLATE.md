# Feature Preflight — [TASK-ID] [TITLE]

**Status:** PROPOSED / APPROVED / BLOCKED  
**Portal / feature:**  
**Owner / branch / base commit:**  
**Allowed write paths:**  
**Forbidden/shared paths:**  

## 1. Request and evidence
- Acceptance criteria (in user's words):
- Current code/docs/exports inspected (paths + relevant symbols):
- Assumptions, tagged SOURCE-VERIFIED / TEAM-STATED / PROPOSED / UNKNOWN:

## 2. UI reuse decision
| Need | Existing components checked | Decision (REUSE/COMPOSE/LOCAL/PROPOSE COMMON) | Evidence |
|---|---|---|---|
| | | | |

## 3. Accessibility, i18n, and Playwright contract
- Accessibility semantics and accessible names:
- Keyboard/focus behavior:
- Loading/error/empty/validation states:
- Translation namespaces and keys:
- Locale coverage: `en-US`, `vi-VN`, or documented scope:
- `Accept-Language` behavior:
- `data-testid` decision and exception rationale:
- Planned role/name/label and interaction tests:

## 4. Query & cache decision
| Query / data | Key + parameters | staleTime / gcTime | Identity/sensitivity | Invalidation / cancellation |
|---|---|---|---|---|
| | | | | |

`No server queries` is valid if the task has none; do not leave unexamined.

## 5. Performance
- Expected scale / observed issue:
- Chosen optimizations / deliberately deferred optimizations:
- Metric or justification:
- Decision: NOW / LATER / NO

## 6. Unknowns and blockers
| Unknown | Impact | Needs who to decide? | Can safe work proceed? |
|---|---|---|---|
| | | | |

## 7. Ownership and implementation
- Expected files added/modified:
- Any dependency / lockfile / shared export / router / auth change? (approval required):
- Proposed implementation steps:
- Tests: happy path, error, empty, loading, a11y, cache/invalidation:

## 8. Explicit request for decision
- `READY TO IMPLEMENT` / `STOP — OWNER APPROVAL REQUIRED` / `BLOCKED — BACKEND CONTRACT UNKNOWN`
- Questions for human owner (as few and precise as possible):
