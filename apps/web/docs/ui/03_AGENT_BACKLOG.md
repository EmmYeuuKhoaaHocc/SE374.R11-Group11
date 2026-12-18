# NeuroScan FE — Agent Execution Backlog (UI Library)

**Purpose:** give coding agents executable, bounded tasks with dependencies, file ownership, and acceptance criteria. **Do not** implement the full Frontend Blueprint or real Fee/FAS/Top-Up business UI yet.

## 0. Stable context agents must preserve

- Existing monorepo: `apps/admin-portal`, `apps/e-service`, `packages/api-client`.
- React 19 + TypeScript + Vite 8, npm Workspaces, React Router 7, TanStack Query 5. Use the **actual installed versions**, do not blindly change the dependency stack.
- Root `npm run build` builds both apps; root `npm run test` runs workspace tests. There are currently **34 expected baseline tests** (API client 18, admin router 8, e-service router 8); first verify actual current count before claiming pass.
- Feature-based router and manifest registry are in place in both portals. Do not rewrite routing as part of UI package work.
- Both portals use backend-managed app sessions. Backend retains access and refresh tokens. E-Service uses Singpass; Admin uses a **different**, possibly internal, identity provider. Session ID transport is not confirmed. **UI work must not implement auth or token refresh.**
- Existing baseline `@neuroscan/api-client` must not be rewritten during UI work.
- UI library spec: `01_CSS_STRATEGY.md` and `02_UI_LIBRARY_ARCHITECTURE.md` are source of truth for this workstream.

## 1. Parallelism and code ownership

**Do not start all agents simultaneously.** Run Foundation Owner task first, integrate it, then parallelize independent component directories.

| Exclusive file area | Owner |
|---|---|
| `packages/ui/package.json`, `packages/ui/src/index.ts`, `packages/ui/src/styles/**`, root lockfile, app UI imports | Foundation/Integration Agent |
| `packages/ui/src/components/Button/**`, `IconButton/**`, `Spinner/**` | Agent A |
| `packages/ui/src/components/TextField/**`, `Textarea/**`, `FormField/**` | Agent B |
| `packages/ui/src/components/Select/**`, `Checkbox/**`, `RadioGroup/**` | Agent C |
| `packages/ui/src/components/Badge/**`, `Alert/**`, `Card/**`, `EmptyState/**` | Agent D |
| `packages/ui/src/components/Dialog/**`, `ConfirmDialog/**` | Agent E (after approved accessibility primitive/dependency strategy) |
| `packages/ui/src/components/Table/**`, `Pagination/**`, `Tabs/**`, `Breadcrumb/**` | Agent F (P1, after M1/M2) |
| Final exports, dependency changes, app integration, CI, docs acceptance | Integration Agent only |

Agents must modify **only assigned folders**, plus test files within them. For required package changes, ask integration owner; do not have multiple agents change `src/index.ts` or `package-lock.json` in parallel.

## 2. Task backlog

| ID | Priority | Task / owner | Dependency | Deliverable / Done criteria |
|---|---|---|---|---|
| UI-001 | P0 | Audit current app CSS and baseline / Integration | None | Identify Vite scaffold conflicts, capture baseline build/test; report no unrelated edits |
| UI-002 | P0 | Create `@neuroscan/ui` workspace package / Integration | UI-001 | Package exports, source TSX/CSS resolution in both apps; no duplicate React runtime |
| UI-003 | P0 | Semantic design tokens, reset, typography / Integration | UI-002 | `@neuroscan/ui/styles.css`, documented neutral tokens; one-time imports, app override points |
| UI-004 | P0 | Component test harness / Integration | UI-002 | Vitest + jsdom + RTL/user-event/jest-dom setup; `npm run test -w @neuroscan/ui` succeeds on a smoke test |
| UI-005 | P0 | Button + IconButton + Spinner / Agent A | UI-003,004 | CSS Modules, docs, keyboard/disabled/loading tests; no extra globals |
| UI-006 | P0 | FormField + TextField + Textarea / Agent B | UI-003,004 | Label/error/hint association, keyboard, aria-invalid, controlled behavior tests |
| UI-007 | P0 | Native Select + Checkbox + RadioGroup / Agent C | UI-003,004 | Native first, label semantics, tested keyboard and state behavior |
| UI-008 | P0 | Badge + Alert + Card + EmptyState / Agent D | UI-003,004 | Semantic tones, slot composition, accessible informative states |
| UI-009 | P0 | Dialog + ConfirmDialog / Agent E | UI-003,004, dependency approval | Focus trap/restoration, Escape handling, aria labels, confirm/cancel tests; no custom insecure focus hack |
| UI-010 | P0 | Aggregate exports & CSS integration / Integration | UI-005..009 | Stable `@neuroscan/ui` public API, imports in both apps, visual smoke checks and builds |
| UI-011 | P1 | Table primitives + Pagination / Agent F | UI-010 | Accessible markup, parent-controlled pagination, no fetching logic |
| UI-012 | P1 | Tabs + Breadcrumb / Agent F | UI-010 | Keyboard behaviors and optional React Router adapter left to apps (UI core no Router dependency) |
| UI-013 | P1 | Responsive component showcase/docs / Integration | UI-010 | Usage examples, props, variants, accessibility notes; choose tooling compatible with Vite 8 or lightweight dev-only showcase |
| UI-014 | P1 | Accessibility + visual QA / Integration/QA | UI-010..013 | Keyboard, focus, responsive, zoom, contrast, regression evidence and issue log |
| UI-015 | P1 | App layout shells / App owners | UI-010 | Admin shell and E-Service shell built using shared primitives; portal-specific layouts remain inside apps |
| UI-016 | P1 | Review shared UI boundary and release v1 / Architecture owner | UI-014,015 | Public API approved, docs and tests green, no business/auth leakage |
| UI-017 | P2 | Optional advanced UI set | UI-016 + real feature requirements | DataTable, DatePicker, FileUpload, Combobox, Toast, Stepper on demand |
| UI-018 | P2 | Frontend Blueprint | UI-016 + app/auth foundation | Separate later workstream with routing, UI, API, TanStack Query, forms, tests |

**First sprint scope recommendation:** UI-001 through UI-010 (P0). P1/P2 are planned, **not prerequisites for starting every business feature**.

## 3. Agent execution sequencing

```text
Integration Agent: UI-001 → UI-002 → UI-003 → UI-004
                               |
                               v
     Agents A/B/C/D/E run independent component folders in parallel
                               |
                               v
Integration Agent: UI-010 → root build/test + both portals render components
                               |
                               v
         P1 data/navigation/docs/QA → app layouts → UI v1 sign-off
                               |
                               v
       Later: frontend Blueprint, after app/session foundations stabilize
```

Important: App layout work can begin once necessary primitives land, without waiting for every P1 component.

## 4. Mandatory instructions to put in every agent prompt

1. Read `01_CSS_STRATEGY.md` and `02_UI_LIBRARY_ARCHITECTURE.md` before coding.
2. Inspect the **actual current repository** and installed dependencies; don't assume sample paths or versions are already present.
3. Work only on assigned files; never reformat unrelated files, alter routers or feature API layers.
4. Do not change package/lockfile/shared `index.ts` without integration owner approval.
5. No Tailwind, global CSS selectors for components, CSS-in-JS, or unapproved UI libraries.
6. Use CSS Modules + `--ns-*` semantic tokens. No raw business or design assumptions.
7. No Singpass/IdP integration, token storage/refresh, permission enforcement or business API calls in UI components.
8. Add meaningful tests, accessible semantics, keyboard states and short usage docs.
9. Run the narrow component test suite and relevant typecheck/build; report commands/results accurately (no invented passes).
10. Return: modified files, concise API choices, tests executed, failures/blockers, integration requests.

## 5. Copy/paste prompts for agent handoff

### Agent 0 — Foundation / Integrator (run first)

> You are the NeuroScan Frontend UI Foundation owner. Read `01_CSS_STRATEGY.md`, `02_UI_LIBRARY_ARCHITECTURE.md`, and `03_AGENT_BACKLOG.md`. Audit the existing npm-workspace monorepo without changing architecture outside the UI workstream. Implement tasks UI-001 to UI-004: create `@neuroscan/ui` with source exports and stylesheet exports suitable for the existing Vite apps; add semantic CSS tokens/reset/typography; configure Vitest + jsdom + React Testing Library and one smoke test. Wire a minimal non-business stylesheet into both apps; remove only conflicting Vite scaffold styling after checking differences. Keep all package/lockfile/root barrel ownership to yourself. Do not implement business screens, auth, router changes, or future Blueprint. Run root build/test and package tests, report exact outcomes, files changed, and what component agents may safely edit. Stop after this checkpoint.

### Agent A — Actions

> You own only `packages/ui/src/components/{Button,IconButton,Spinner}/**`. Read all three UI handoff docs. Implement UI-005 using the existing foundation, CSS Modules and semantic tokens. Support native button props, accessible icon-only naming, loading/disabled and keyboard behavior. Write component tests and short usage examples. Do not edit package.json, global CSS, package barrel, app code or lockfile. Report desired named exports for the integrator. Stop after tests and review.

### Agent B — Text form controls

> You own only `packages/ui/src/components/{FormField,TextField,Textarea}/**`. Read all three UI handoff docs. Implement UI-006 with accessible label/hint/error associations, correct native controlled/uncontrolled behavior, CSS Modules and semantic tokens. Include tests for invalid/disabled/keyboard input. Do not edit package-level shared files or app code. Report exports needed. Stop after tests.

### Agent C — Choice controls

> You own only `packages/ui/src/components/{Select,Checkbox,RadioGroup}/**`. Read all three UI handoff docs. Implement UI-007. Prefer native HTML select and semantic fieldsets where appropriate, with accessible labels, errors and keyboard support. Use CSS Modules and shared semantic tokens. No heavy custom select implementation. Add tests and examples, don't touch shared package/lockfile/index exports. Stop after tests.

### Agent D — Feedback & surfaces

> You own only `packages/ui/src/components/{Badge,Alert,Card,EmptyState}/**`. Read all three UI handoff docs. Implement UI-008 using semantic tones/slots. Ensure status is not conveyed solely by color and include appropriate semantics for alerts. CSS Modules, accessible tests, examples. Do not touch global tokens, package.json, app code or aggregate barrel. Stop after tests.

### Agent E — Dialogs (after primitive choice approved)

> You own only `packages/ui/src/components/{Dialog,ConfirmDialog}/**`. Read all three UI handoff docs. Implement UI-009 using an accessible, approved headless dialog primitive if needed. Before adding any dependency, send the package request to the integration owner; do not change shared lockfile yourself. Cover focus management, focus restoration, Escape/overlay behavior, accessible naming and confirm/cancel interaction with tests. No business-confirmation assumptions, no app changes. Stop after tests.

### Agent Integration — Merge and smoke tests

> You are the sole UI integration owner. Component agents have finished in disjoint folders. Review API conventions, accessibility and CSS strategy. Implement UI-010: curate root named exports, reconcile requested dependency changes, wire shared CSS once in both apps, add a small dev-only smoke usage (do not expose demo routes in production), ensure component styles do not leak, and validate `npm run test` plus `npm run build` at monorepo root. Confirm baseline routing/api-client tests remain green. Document actual results and unresolved issues. Do not begin Blueprint or advanced P2 components.

## 6. Quality gates (do not advance without passing)

**Gate G0 — Foundation ready:** `@neuroscan/ui` resolves from both apps; stylesheet loads once; isolated UI tests pass; baseline tests/build pass.

**Gate G1 — Components ready:** P0 component folder tests pass; each has documented public props, semantic token usage, keyboard/accessibility behaviors; no unexpected new dependency.

**Gate G2 — UI v1 integrated:** root test/build pass, Admin and E-Service smoke use succeeds, 0 unexpected global style collisions, owner-reviewed exports, shared CSS import points clear.

**Gate G3 — Ready for Blueprint (later):** app layouts/auth/session interfaces stabilized, no unresolved global UI API-breaking work, standard feature module contracts agreed.

## 7. Deferred / open decisions

- Final visual branding/Figma, typography/font license and exact color palette.
- Whether/when dark mode is required.
- Accessible headless primitive choice for Dialog/Popover (evaluate compatibility with existing Vite/React before install).
- Storybook or alternative component showcase compatibility with current Vite version.
- Specific DataTable behavior, date/locale handling, file upload constraints and payment/FAS UI (require business/backend contracts).
- Session ID delivery mechanism (HttpOnly cookie vs other); intentionally irrelevant to the generic UI package.
