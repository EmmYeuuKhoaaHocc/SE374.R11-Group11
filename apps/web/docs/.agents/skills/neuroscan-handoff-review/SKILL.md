---
name: neuroscan-handoff-review
description: Use when finishing an NeuroScan frontend change or reviewing another coding agent's work. Verify actual diff, architectural boundaries, reported commands and open decisions before integration.
---

# NeuroScan Agent Handoff Review Skill

1. Compare final diff to approved preflight and allowed write paths. Flag unexpected cross-feature, shared package, app-router, auth or lockfile edits.
2. Verify components were reused appropriately and new components have a justification; inspect actual `@neuroscan/ui` exports.
3. Verify cache keys, invalidation, sensitivity/identity boundaries, data pagination, BE message handling and auth assumptions.
4. Confirm tests/build/typecheck/lint results from actual output. If commands were not run or browser was unavailable, state that explicitly. Do not infer remote GitHub CI status.
5. For reported test failures, distinguish actual assertion issues from Windows worker resource contention / `spawn EPERM`; do not silence tests without diagnosis.
6. For UI changes, verify role/name/label-based tests, keyboard/focus tests, locale coverage for `en-US` and `vi-VN` where applicable, `Accept-Language` behavior, and the justification for every new `data-testid`.
7. Use `docs/agent-governance/templates/AGENT_HANDOFF_TEMPLATE.md` in the final report and list unresolved risks and owner approvals.
8. Do not automatically merge or modify another agent's files to 'tidy up' the solution; ask the integration owner.
