# UI Reuse Catalog & Component Promotion Policy

**Authority:** this document is a discovery checklist, **not** a substitute for `packages/ui/src/index.ts`, component TypeScript props, READMEs, or Storybook. The inventory below comes from previous implementation reports and must be re-checked against current source.

## Existing reported `@neuroscan/ui` components (20)

| Group | Components | Typical use |
|---|---|---|
| Actions | `Button`, `IconButton`, `Spinner` | Click/actions, icon-only actions, progress state |
| Form | `FormField`, `TextField`, `Textarea`, `Select`, `Checkbox`, `RadioGroup` | Validated accessible data entry |
| Feedback/surfaces | `Badge`, `Alert`, `Card`, `EmptyState` | Status, messages, content containers |
| Overlay | `Dialog`, `ConfirmDialog` | Modal workflows, async destructive confirmation |
| Data/navigation | `Table`, `Pagination`, `Tabs`, `Breadcrumb`, `DataTable` | Semantic tabular display, page-based control, navigation |

No `apps/ui-showcase/` workspace exists in the current checkout. Do not
assume Storybook stories are available; when a component showcase is added,
confirm its actual path, story names and states before relying on it. Avoid
inventing props based on the component name alone.

## Mandatory reuse search (before any new component)

1. Read `packages/ui/src/index.ts` (root public API) and inspect the matching component's `.tsx`, `README.md`, and tests.
2. Search for a similar feature-local implementation, but do **not** deep-import another feature's private component.
3. Check Storybook usage/states and whether composition of two existing common components solves the problem.
4. Classify as `REUSE`, `COMPOSE`, `FEATURE-LOCAL`, or `PROPOSE COMMON`, with one-sentence evidence.
5. Only then start writing markup. If `PROPOSE COMMON`, stop and submit a proposal to the integration owner.

Illustrative CLI commands from `FrontEnd`:

```powershell
Get-Content packages/ui/src/index.ts
rg "export (\{|\*|type)|DataTable|ConfirmDialog|TextField" packages/ui/src
rg "function .*Table|const .*Table" apps/admin-portal/src/features apps/e-service/src/features
```

`rg` requires ripgrep; `git grep` or PowerShell `Select-String` are alternatives.

## Decision rule: common versus local

**Prefer `@neuroscan/ui`** if a public component already fulfills the accessible interaction and styling needs. Prefer **composition** when multiple existing primitives cover it.

A component remains **feature-local** if it uses a domain DTO, feature hooks, permissions, special workflow, business terminology, or backend-specific semantics. Example: `FeeStatusBadge` may be feature-local composition of `Badge`.

**Propose common** if it is domain-independent, has a stable API, uses only shared tokens, is plausibly useful in more than one feature/portal, and can have meaningful tests/accessibility rules. Reuse by two features is strong evidence, not an absolute threshold.

**Do not promote** for one-off convenience, API wrappers, domain-specific validation, speculative future reuse, or duplicating an existing component with a new name.

## Proposed component process

Use `docs/agent-governance/templates/COMMON_COMPONENT_PROPOSAL.md`. Include:
existing alternatives; examples from at least one concrete use case; why
composition fails; props sketch; accessibility requirements; cross-app need;
tests; ownership; impact and migration. Integration/UI owner approves or
rejects **before** common package changes.

When approved, only the integration owner updates `packages/ui/src/index.ts`, package dependencies/lockfile and shared tokens. Component implementer may own an isolated component directory.

## Imports policy

```tsx
// Good
import { DataTable, Badge, ConfirmDialog } from '@neuroscan/ui';

// Not allowed: unstable private deep import
// import { DataTable } from '@neuroscan/ui/src/components/DataTable/DataTable';
```

If an appropriate component seems to be missing, search first, then propose. Never silently create a duplicate `Button`, `Pagination`, `Table`, modal, toast, or form primitive inside a business feature.
