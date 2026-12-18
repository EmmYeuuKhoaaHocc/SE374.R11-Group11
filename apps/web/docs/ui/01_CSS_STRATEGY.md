# NeuroScan FE — CSS Strategy (v1)

**Status:** Proposed implementation standard for the new NeuroScan frontend. This document defines a technical baseline; it is **not** a confirmed visual/brand specification.

## 1. Context and decisions

- Two independent Vite + React + TypeScript SPAs: `apps/admin-portal` and `apps/e-service`.
- Both consume `@neuroscan/ui`, a reusable and **business-agnostic** UI library.
- The previous UniCore architecture used co-located plain CSS and global design tokens. NeuroScan retains co-location and tokens, but introduces **CSS Modules** to prevent accidental style collisions across a larger team.
- **Chosen v1 strategy:** CSS Custom Properties (design tokens) + CSS Modules + minimal global reset/typography. No Tailwind, runtime CSS-in-JS, utility-first framework, or global BEM component classes in v1.
- **Default:** light, neutral, accessible style. Official brand/Figma values can replace tokens later without rewriting components. Do not invent MOE/Singpass branding.

## 2. Boundaries: global vs scoped

| Layer | Files | Allowed responsibility | Prohibited |
|---|---|---|---|
| Shared foundation | `packages/ui/src/styles/{tokens,reset,typography,globals}.css` | Font baseline, semantic tokens, resets, body defaults | Business-specific selectors |
| Shared component | `packages/ui/src/components/<Name>/<Name>.module.css` | Local component styles using tokens | `body`, `h1`, `input`, `button` globals; app layout selectors |
| App theme | `apps/<portal>/src/styles/theme.css` | Override **semantic** token values for that portal | Direct styling of UI package internals |
| App layout | `apps/<portal>/src/app/layouts/*.module.css` | Shell, sidebar, header, responsive app geometry | Generic button/input styling |
| Feature-specific | `apps/<portal>/src/features/<feature>/**/*.module.css` | Composition and domain screen layout | Duplicating generic component rules |

**Import order**, once per app entry (`main.tsx`):

```ts
import '@neuroscan/ui/styles.css';
import './styles/theme.css';
import './styles/app.css'; // only if truly necessary
```

Each component imports its own `*.module.css`; consumers do **not** import individual component styles. After UI integration, remove conflicting Vite scaffold `index.css`/`App.css` rules, not merely stack them on top.

## 3. Design token scheme

**Namespace:** `--ns-*` for all shared tokens. No raw brand hex, spacing pixel constants, or hard-coded elevation values inside component styles where a token applies.

| Category | Examples | Rule |
|---|---|---|
| Primitive palette (foundation only) | `--ns-palette-neutral-100`, `--ns-palette-blue-600` | May contain hex/HSL values; not referenced by components |
| Semantic surfaces | `--ns-color-bg`, `--ns-color-surface`, `--ns-color-surface-muted` | Component-facing background roles |
| Semantic text | `--ns-color-text`, `--ns-color-text-muted`, `--ns-color-text-inverse` | Use for typography and icon colors |
| Semantic intent | `--ns-color-primary`, `--ns-color-on-primary`, `--ns-color-danger`, `--ns-color-success`, `--ns-color-warning`, `--ns-color-info` | Include appropriate text/on-color and soft/background variants as needed |
| Borders/focus | `--ns-color-border`, `--ns-color-border-strong`, `--ns-color-focus-ring` | Distinct focus ring and border tokens |
| Spacing | `--ns-space-1` through `--ns-space-12` | Scale based on `0.25rem` increments, with deliberately selected steps |
| Type | `--ns-font-family`, `--ns-font-size-sm`, `--ns-font-size-md`, `--ns-font-size-lg`, `--ns-line-height-body`, `--ns-font-weight-medium` | Use `rem`; default system font unless design approved |
| Shape | `--ns-radius-sm`, `--ns-radius-md`, `--ns-radius-lg`, `--ns-radius-full` | No arbitrary corners in shared components |
| Elevation | `--ns-shadow-sm`, `--ns-shadow-md`, `--ns-shadow-lg` | Used sparingly |
| Motion | `--ns-duration-fast`, `--ns-duration-normal`, `--ns-ease-standard` | Respect `prefers-reduced-motion` |
| Layering | `--ns-z-dropdown`, `--ns-z-overlay`, `--ns-z-toast` | Document stacking order centrally |

Example (illustrative names and placeholders; not official design values):

```css
:root {
  --ns-space-1: 0.25rem;
  --ns-space-2: 0.5rem;
  --ns-space-3: 0.75rem;
  --ns-space-4: 1rem;
  --ns-radius-md: 0.5rem;
  --ns-font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
  --ns-color-bg: #fff;
  --ns-color-text: #20242a;
  --ns-color-focus-ring: #235dcc;
}
```

This is **only a naming demonstration**. Agent must establish and test a complete internally consistent token set; do not treat these example colors as NeuroScan brand decisions.

### Theme rules

- v1: one neutral/light base theme. `admin-portal` and `e-service` may each override semantic variables through their own `theme.css`, not component internals.
- No dark mode commitment until required; semantic tokens keep the future option open.
- Never use inline styles for routine variant styling; use CSS Module classes or `data-*` states.

## 4. Component styling conventions

- Component directory in `PascalCase`: `components/Button/Button.tsx`, `Button.module.css`, `Button.test.tsx`, `index.ts`.
- CSS Module classes in simple lower camelCase: `.root`, `.label`, `.icon`, `.primary`, `.sizeSm`, `.loading`. No cross-feature selectors.
- Use TS `className` override for external composition, but **do not** require consumers to know internal class names.
- State styling via `:disabled`, `[aria-invalid='true']`, `[data-state='open']`, `:focus-visible` as appropriate.
- Prefer logical CSS properties (`padding-inline`, `margin-block`) where practical.
- Mobile-first breakpoints. Avoid mixing JS breakpoint calculations into generic UI components.
- Avoid `!important`, deep selectors, and component selectors targeting siblings outside the component.
- Use `box-sizing: border-box` in reset; avoid excessively broad reset rules that damage semantic elements.
- Respect browser zoom, 200%+ text resizing, keyboard navigation, pointer/hover differences, and `prefers-reduced-motion`.
- Provide visible focus indicator, label associations, adequate target sizes, and WCAG 2.2 AA contrast as the **quality target**, validated during implementation.
- Keep input native when it gives better accessibility. Reach for approved headless primitives (e.g. Radix) for Dialog/Popover/advanced interactions rather than hand-rolling focus management.

## 5. CSS ownership and change control

- **One design-system owner/integrator** owns `tokens.css`, `globals.css`, package root `index.ts`, `package.json`, and `package-lock.json` changes.
- Component agents own different folders (`Button/`, `TextField/`, etc.) and their tests; they must not independently edit global CSS or the aggregate barrel export file.
- Shared component changes require API review: documented props, variant behavior, accessibility, tests, and backward compatibility.
- Do not introduce an unapproved styling library, icon package, or large UI framework during parallel tasks.
- Business-specific UI stays in the feature. Extract to `@neuroscan/ui` only when stable and generically reusable.

## 6. Anti-patterns

1. Global `.button`, `.card`, `.form-control` rules leaking into pages.
2. Each feature declaring its own blue/gray/spacing constants.
3. Tying shared components to React Router, TanStack Query, Axios, Singpass, roles or NeuroScan FAS logic.
4. Sharing whole business workflows merely because both portals have similar screen names.
5. `DataTable` implementing search, pagination, fetching, permissions and backend DTO transforms all inside one generic component.
6. Relying only on snapshot tests; interactive components need behavior and keyboard tests.
7. Requiring all features to adopt a giant prebuilt framework before requirements/design are settled.

## 7. CSS strategy acceptance criteria

- [ ] All shared components use `.module.css` and semantic tokens.
- [ ] Shared styles are imported **once** by each app via `@neuroscan/ui/styles.css`.
- [ ] Admin and E-Service can apply theme variables independently.
- [ ] A sample shared Button appears in **both** apps without style leakage.
- [ ] No Vite starter styles override the design system.
- [ ] No business or auth dependency inside `@neuroscan/ui`.
- [ ] Tests, typecheck/build, keyboard checks and responsive checks pass.
