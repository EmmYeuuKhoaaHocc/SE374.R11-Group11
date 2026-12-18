---
name: neuroscan-feature-preflight
description: Run before implementing or changing an NeuroScan frontend feature, including plans, route, API, UI, query, test or contract work. Produce a concise preflight gate before code edits.
---

# NeuroScan Feature Preflight Skill

1. Read `docs/AGENTS.md` and `docs/agent-governance/01_ENGINEERING_RULES.md`.
2. Identify exact portal, feature, owner, allowed write paths and baseline. If none were supplied, ask; don't write across multiple apps by default.
3. Inspect current repo using `git grep`/`rg`, `packages/ui/src/index.ts`, `packages/api-client/src/index.ts`, existing feature manifests, app query client, relevant tests. Report what actually exists rather than repeating agent reports.
4. For UI work, read `docs/ui/ACCESSIBLE_UI_PLAYWRIGHT.md`, then execute `../neuroscan-ui-reuse/SKILL.md`; for network state/performance work execute `../neuroscan-cache-performance/SKILL.md`.
5. Classify assumptions and contracts as SOURCE-VERIFIED, TEAM-STATED, PROPOSED, UNKNOWN. Never source NeuroScan backend behavior from sibling personal `BackEnd/`.
6. Use `docs/agent-governance/templates/FEATURE_PREFLIGHT_TEMPLATE.md` as the report structure (in response or ticket; don't create a per-task file unless requested). For UI work, record semantics, accessible names, keyboard/focus, states, i18n keys, locale coverage, `Accept-Language`, and test ID decisions. Clearly state whether READY, STOP/ASK or BLOCKED.
7. Wait for explicit scope/contract approval when blocked or when changes cross the owned file boundary. Approved tasks may proceed inside declared paths only.
8. After code/test work, execute `../neuroscan-handoff-review/SKILL.md`.

Never invent routes, business rules, permission contracts or endpoints to make implementation easier. Use dev-only mocks only with explicit scope approval.
