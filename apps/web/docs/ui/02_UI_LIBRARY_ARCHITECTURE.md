# NeuroScan FE — UI Library Architecture & Component Contract (v1)

**Scope:** architecture/design specification for `packages/ui` only. Do **not** implement the Frontend Blueprint feature or production business screens in this workstream.

## 1. Architecture principles

1. **Presentational first**: reusable components accept props, callbacks and accessible HTML attributes; no business API calls, auth/session logic or route definitions.
2. **Two consuming apps**: both `apps/admin-portal` and `apps/e-service` import from `@neuroscan/ui`, but maintain separate page layouts and feature code.
3. **Scoped styling**: CSS Modules + CSS variables, documented in `01_CSS_STRATEGY.md`.
4. **Public API only**: consumers import named exports from `@neuroscan/ui`; no imports into internal `src/` paths.
5. **Controlled where appropriate**: inputs support standard controlled/uncontrolled patterns and native attributes; avoid custom state management if native HTML works.
6. **Accessibility**: semantic DOM and keyboard functionality are part of Definition of Done (WCAG 2.2 AA target).
7. **Component tests**: behavior, interaction, disabled/error/loading and keyboard scenarios; no backend dependencies.
8. **Minimal dependencies**: keep React as peer dependency, test libraries as development dependencies, introduce headless primitives only when justified.

## 2. Proposed folder layout

```text
repository/
├── packages/
│   └── ui/
│       ├── package.json
│       ├── tsconfig.json                 # if needed for isolated typechecking
│       ├── src/
│       │   ├── index.ts                  # public exports; integration owner only
│       │   ├── styles/
│       │   │   ├── index.css             # public stylesheet entry
│       │   │   ├── tokens.css
│       │   │   ├── reset.css
│       │   │   ├── typography.css
│       │   │   └── globals.css
│       │   ├── components/
│       │   │   ├── Button/
│       │   │   │   ├── Button.tsx
│       │   │   │   ├── Button.module.css
│       │   │   │   ├── Button.test.tsx
│       │   │   │   └── index.ts
│       │   │   ├── IconButton/
│       │   │   ├── TextField/
│       │   │   ├── Textarea/
│       │   │   ├── Select/
│       │   │   ├── Checkbox/
│       │   │   ├── RadioGroup/
│       │   │   ├── FormField/
│       │   │   ├── Spinner/
│       │   │   ├── Badge/
│       │   │   ├── Alert/
│       │   │   ├── Dialog/
│       │   │   ├── ConfirmDialog/
│       │   │   ├── Card/
│       │   │   ├── EmptyState/
│       │   │   ├── Table/
│       │   │   ├── Pagination/
│       │   │   ├── Tabs/
│       │   │   └── Breadcrumb/
│       │   └── test/
│       │       ├── setup.ts
│       │       └── render.tsx            # optional shared test helpers
│       └── README.md
├── apps/
│   ├── admin-portal/src/styles/theme.css
│   └── e-service/src/styles/theme.css
└── docs/
    └── ui/                              # optional usage/decision docs
```

**Do not create empty directories for every future P1/P2 component on Day 1**; this is the target organization. Build only the folders of implemented components.

## 3. Package contract

Suggested `packages/ui/package.json` pattern (verify against installed React/npm/Vite versions before writing):

```json
{
  "name": "@neuroscan/ui",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": {
      "types": "./src/index.ts",
      "default": "./src/index.ts"
    },
    "./styles.css": "./src/styles/index.css"
  },
  "peerDependencies": {
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "scripts": {
    "test": "vitest run"
  }
}
```

- Pattern mirrors the **workspace source exports** already used by `@neuroscan/api-client`, avoiding a separate package build in v1. The integrator must verify both Vite app production builds resolve TS/TSX and CSS correctly.
- Versions are examples/constraints, **not instructions to downgrade** currently installed dependencies.
- Type packages and test tooling (`vitest`, `jsdom`, React Testing Library, `user-event`, jest-dom matchers) are development-only and must be installed/configured by the foundation owner.
- If the UI package is later published or consumed outside Vite, introduce an explicit package build/declarations pipeline first.
- Do not add `axios`, `@tanstack/react-query`, `react-router`, or any NeuroScan business package as UI dependencies.

## 4. Component public API conventions

- Explicit named exports from `src/index.ts`, curated by one integrator.
- Every component exports its Props type where useful (e.g. `ButtonProps`).
- Accept `className` for consumer layout; forward DOM props and refs when appropriate.
- Use `React.ComponentPropsWithRef<'button'>` or equivalent native prop extension, not ad hoc redefinition of HTML attributes.
- Prefer `children` for content and consistent variants (`primary`, `secondary`, `outline`, `ghost`, `danger`), sizes (`sm`, `md`, `lg`) where applicable. A component does **not** need every possible variant.
- `disabled` behavior must use native semantics; loading actions must prevent duplicate interactions and expose loading state accessibly.
- No surprise side effects: do not navigate, fetch, mutate, or store session data inside UI primitives.
- Use `aria-*`, `label`/`htmlFor`, `aria-describedby`, `aria-invalid`, and semantic HTML as appropriate.
- Public props must be documented with usage examples in component doc or gallery.

Example desired consumer experience (API proposal, not implementation):

```tsx
import { Button, TextField, Alert } from '@neuroscan/ui';

<Button variant="primary" isLoading={saving} onClick={save}>Save</Button>
<TextField label="Reference" value={value} onChange={onChange} />
<Alert tone="error">Could not save changes.</Alert>
```

## 5. UI state and boundaries

- **No app state**: UI components can keep ephemeral interaction state required by the component (e.g. controlled/uncontrolled Dialog open, Tabs selection), but must not own TanStack Query cache or auth state.
- **No financial rules**: currency display/formatting can eventually be generic, but FAS deductions, Education Account balances and top-up calculations belong to backend/domain features.
- **No portal identity**: both portals can share primitives, but own their respective shells, menus and permissions.
- **No global theme switcher in v1**: expose semantic tokens first; add theme control only once the requirement exists.

## 6. v1 component inventory / order

| Wave | Components | Why |
|---|---|---|
| Foundation / P0 | Tokens, reset, typography, UI package, component test harness | Required by all UI work |
| P0: Actions & feedback | `Button`, `IconButton`, `Spinner`, `Badge`, `Alert` | Daily forms and state feedback |
| P0: Form primitives | `FormField`, `TextField`, `Textarea`, native-first `Select`, `Checkbox`, `RadioGroup` | Common data entry; accessibility central |
| P0: Basic layout & overlays | `Card`, `Dialog`, `ConfirmDialog`, `EmptyState` | Reusable feature composition and user confirmation |
| P1: Data & navigation | `Table` primitives, `Pagination`, `Tabs`, `Breadcrumb` | Listing/detail flows and shell navigation |
| P1: Additional primitives | `Skeleton`, `Tooltip`, `Popover`, `Divider`, `Switch` | After primary screens exist |
| P2: Composite/complex | `DataTable` with optional sorting, `DatePicker`, `FileUpload`, `Combobox`/`MultiSelect`, `Toast` system, `Stepper`, `FilterBar` | Wait for feature requirements; agree contracts before building |

**Strong guardrail:** `Table` (presentational markup) and `DataTable` (behavior-rich composite) are not the same component. Never bundle fetching, authorization, query keys and server pagination into generic Table.

## 7. Example API decisions that agents should align on

| Component | Important API/behavior |
|---|---|
| Button | variants, sizes, disabled, `isLoading`, `type` defaults to `button` to prevent accidental form submit, optional start/end icon slots |
| IconButton | requires accessible name (`aria-label`), tooltip optional later |
| TextField / Textarea | `label`, `hint`, `error`, id association; native value/onChange; error via `aria-describedby`/`aria-invalid` |
| Select | v1 native select (keyboard/screen reader friendly); add advanced custom select only with a real use case |
| Checkbox / RadioGroup | controlled and uncontrolled semantics, required/disabled, fieldset/legend where needed |
| Badge / Alert | meaningful semantic tones (`neutral`, `info`, `success`, `warning`, `error`); do not convey meaning solely through color |
| Dialog | focus management, escape/overlay handling, appropriate heading, scroll behavior; prefer approved accessible headless primitives |
| ConfirmDialog | built on Dialog with explicit confirm/cancel handling; no assumptions about business deletion/payment semantics |
| Card / EmptyState | purely presentational, flexible composition slots |
| Table / Pagination | controlled state from parent, simple semantics; no API dependencies |

## 8. Definition of Done — every component

1. Code is confined to its component folder (except an explicitly reviewed shared change).
2. Exported public API and example documented; TypeScript compile passes.
3. CSS Module uses semantic tokens; no style bleed in Admin or E-Service.
4. Correct native DOM semantics and ARIA; works with keyboard.
5. Important states covered: normal, hover/focus, disabled, invalid/loading/empty when applicable.
6. Unit/component tests cover core interactions and failure states; tests run in CI mode.
7. Responsive at narrow/mobile width; zoom and reduced-motion checked where applicable.
8. No portal/feature/auth/finance dependency, and no uncontrolled global CSS.
9. Integrated in a small demo/gallery or app smoke usage with both portal builds passing.

## 9. Integration milestones

- **M0:** Package skeleton + token stylesheet resolves in both apps; test harness works.
- **M1:** Button + Spinner render in both apps, have tests, package exports stable.
- **M2:** Basic forms, feedback and Dialog are reusable and keyboard-safe.
- **M3:** App shells can be built using UI components; basic tables/pagination available.
- **M4:** Frontend Blueprint reference feature developed **after** UI v1 and app/auth foundation, consuming public `@neuroscan/ui` exports.
