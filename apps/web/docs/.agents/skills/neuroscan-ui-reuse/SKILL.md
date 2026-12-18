---
name: neuroscan-ui-reuse
description: Use whenever an agent is about to create JSX UI, a component, form input, table, modal, navigation element or shared UI export. Prevent duplicate common components and require a promotion proposal when appropriate.
---

# NeuroScan UI Reuse Skill

1. Read `docs/agent-governance/02_UI_REUSE_CATALOG.md` and `docs/ui/ACCESSIBLE_UI_PLAYWRIGHT.md`; confirm actual exports at `packages/ui/src/index.ts`.
2. Inspect relevant existing `.tsx`, `README.md`, tests and Storybook examples rather than guessing props or variants.
3. Search feature-local components for equivalent patterns. Do not import from another feature's private folder; use composition or request promotion.
4. For each requested UI element write one decision: `REUSE`, `COMPOSE`, `FEATURE-LOCAL`, `PROPOSE COMMON`.
5. `REUSE` and `COMPOSE`: implement using the root `@neuroscan/ui` package. Don't copy HTML/styles of an existing primitive.
6. `FEATURE-LOCAL`: allowed only for domain-specific logic, DTO/presentation, feature state or workflow; compose common primitives where possible.
7. `PROPOSE COMMON`: fill `docs/agent-governance/templates/COMMON_COMPONENT_PROPOSAL.md`, mark STOP/ASK and wait. Do not edit `packages/ui/` exports, dependencies or tokens without integration owner approval.
8. Test the actual role/name/label contract, keyboard and focus behavior, disabled/loading states, responsive behavior and style tokens as applicable.

Final report must state which shared components were reused and why a new component, if any, was justified.
