# NeuroScan Frontend — Agent Operating Rules

**Scope:** this repository (`neuroscan-frontend/`). This file is stored in
`docs/`, but its rules apply to the frontend repository as a whole. If an older
document conflicts with the real source tree or a newer approved decision, do
not guess: report the conflict.

## Sources of truth (in priority order)

1. Explicit current task and approved decisions from the human owner.
2. Current repository code, public exports, tests, and actual workspace scripts.
3. Current `docs/auth`, `docs/blueprint`, `docs/development`, and `docs/ui` documents, noting status labels (TEAM-STATED, PROPOSED, UNKNOWN).
4. Older legacy UniCore examples and earlier agent reports are **references**, never official NeuroScan contracts.

**Hard boundary:** The backend platform is located in sibling `BrainRape/`:
1. `.NET 8 WebApi` (Port 5000) handles Doctor/Admin accounts, Hospital administration, and JWT tokens.
2. `Python Worker` (Port 8000) handles 3D Residual U-Net volumetric MRI segmentation.
3. `Mock VNeID` handles identity and practitioner/hospital verification.
Never invent undocumented endpoints; always verify against backend specifications.

## Mandatory Medical & PHI Data Privacy Rules

As a clinical healthcare platform, NeuroScan adheres to strict data protection standards (HIPAA / GDPR / PHI):

- **Protected Health Information (PHI)**: Patient names, medical record numbers, diagnoses, scan results, and personal citizen identifiers (CCCD/NRIC) must be protected.
- **Co-browse Masking**: Any element rendering patient-identifying data or medical records MUST use `data-phi` or `data-sensitive` attributes. `@neuroscan/co-browse` automatically redacts these elements from officer/support remote streams.
- **Excluded Routes**: Payment, authentication, and credential callback routes are excluded from screen capturing by default in `@neuroscan/co-browse`.
- **Diagnostic Safety**: Never manipulate or alter raw segmentation volume metrics in UI display without verifiable metadata from the Python AI worker.

## Mandatory BEFORE-CODE workflow

For every nontrivial task, read `docs/agent-governance/01_ENGINEERING_RULES.md` and write a brief PRE-FLIGHT REPORT using `docs/agent-governance/templates/FEATURE_PREFLIGHT_TEMPLATE.md`. Before creating any UI component, read `docs/agent-governance/02_UI_REUSE_CATALOG.md` and inspect `packages/ui/src/index.ts`, the component's source/docs, and relevant showcase examples when that workspace exists. The current checkout has no `apps/ui-showcase` workspace. For API, query, cache, or performance work, read `docs/agent-governance/03_CACHE_PERFORMANCE_POLICY.md`.

At minimum, preflight must state:

- Existing component/hook/API to reuse; search evidence or explicit 'not found'.
- Cache policy for each new query: key, stale time, persistence, invalidation, sensitivity.
- Performance: measurable risk, cheapest valid approach, whether optimization is necessary now.
- Unknown or conflicting contracts; which require human/backend confirmation.
- Exact editable paths and other agents who own related files.
- Tests, accessibility, error and loading cases; minimal implementation plan.

## Mandatory UI quality and localization rules

For every task that creates or changes UI, the Agent MUST read `docs/ui/ACCESSIBLE_UI_PLAYWRIGHT.md` before editing code. The guide is a binding engineering requirement, not optional QA advice.

The UI preflight must explicitly record:

- the semantic control and landmark used for each new interaction;
- accessible names, labels, hints, and error relationships;
- keyboard behavior, focus movement, Escape behavior, and focus restoration where relevant;
- loading, error, empty, validation, and success states;
- how repeated actions retain item context;
- whether `data-testid` is used and why a semantic locator is insufficient;
- translation namespaces and keys for all user-facing text and accessible copy;
- locales that must be tested;
- whether each backend request sends the current locale through `Accept-Language`.

Agents MUST NOT add hardcoded user-facing text, `aria-label`, dialog titles, or error messages when the application has an i18n path for that content. Do not create clickable `div`/`span` elements, incomplete custom widgets, or tests that depend on CSS classes, DOM position, XPath, array indexes, or fixed timeouts as primary locators.

### Feature-owned i18n resources

- Feature copy belongs in `apps/<app>/src/features/<feature>/resource.ts`. App-shell copy belongs in `apps/<app>/src/app/resource.ts`.
- Every resource file default-exports `defineResources({ "en-US": ..., "vi-VN": ... })` from `@neuroscan/i18n`. Both locales must expose the same leaf-key shape.
- Resource files are discovered automatically from `src/app/register-resources.ts`. Do not add feature imports to a central resource file or manually edit the registry when adding a feature resource.
- New feature keys use `features.<featureKey>.*`. Do not add new content under another feature's key or depend on another feature's resource for new copy.
- `@neuroscan/i18n` owns only genuinely shared, business-agnostic `common.*` copy. Editing its common resource is a shared-boundary change and requires the same owner approval as other shared package changes.
- If wording happens to match across features but is still business-specific, keep it in each owning feature. Propose common promotion only when the concept is stable and reusable across apps/features.
- Tests that render feature UI use the app test setup, which loads the same auto-discovered resources as runtime. Do not add per-test resource registration unless testing the registration API itself.

If an accessibility, localization, or locale-header requirement cannot be met with the available contract, the Agent must stop and record `BLOCKED / ASK` with the missing decision. It must not silently waive the requirement.

**STOP and ask** before inventing official BE contracts, editing a shared file owned by another agent, adding dependencies, changing package exports/tokens/lockfile, creating/promoting common UI without owner approval, touching auth behavior without a confirmed contract, or taking an unapproved dependency on another feature.

Do not treat 'no answer yet' as permission to make a guess. A blocked task may still produce docs/proposals/tests that do not assert unknown contracts.

## Architecture boundaries

- Two independent apps: `apps/admin-portal`, `apps/e-service`. Never share feature-specific state or import app code across apps.
- Feature-first structure; every business feature owns `manifest.ts`, pages, components, api, hooks, tests. Router auto-registers feature manifests. Do not edit central router to register a feature.
- `@neuroscan/ui`: business-agnostic, reusable presentation. Use package root exports, not deep internal imports. CSS Modules + `--ns-*` semantic tokens; no new styling framework or duplicate component.
- `@neuroscan/api-client`: common HTTP transport, `ApiResponse<T>` and pagination contracts. Feature API layer owns endpoint-specific DTOs. Backend provides suitable business messages; FE supplies safe transport fallbacks.
- `@neuroscan/i18n`: shared `common.*` resources, feature-resource registration API, provider, locale persistence, and current-locale access. Apps own and auto-register app/feature copy, then pass its locale accessor to `@neuroscan/api-client`.
- TanStack Query for remote server state. Do not duplicate fetched state in `useEffect`/local state without a documented need. UI DataTable accepts server-supplied rows; it never fetches, sorts, filters, or slices them.
- Admin auth **planned**: custom login, in-memory access token, backend-set HttpOnly refresh cookie. Endpoints/token lifecycle remain unconfirmed. E-Service Singpass is separate, browser-facing transport unconfirmed. Do not invent auth flows.
- Reference Records/MSW is a **demo only**. Do not copy mock endpoints/DTOs as official BE contracts; do not enable mocks in production.
- User-facing copy and accessible names belong to i18n resources; feature API requests use the current locale when the backend contract requires localized responses.

### API response boundary (mandatory)

For JSON endpoints that follow the NeuroScan envelope, the feature API method
MUST type the Axios response as `ApiResponse<T>` from `@neuroscan/api-client`.
Use the shared `unwrap(response.data, response.status)` helper to return the
endpoint DTO from the feature API boundary:

```typescript
const response = await api.get<ApiResponse<UserDto>>("/users/me");
return unwrap(response.data, response.status);
```

Do not expose raw `AxiosResponse` objects to hooks/pages and do not invent
endpoint-specific shapes such as `response.user`, `response.data.user`, or
ad-hoc envelope validators. The global Axios client deliberately keeps the
transport response unchanged; unwrapping belongs in the feature API service.

For successful no-content endpoints (`204` or an explicitly documented
`data: null` contract), do not call `unwrap`; return `void`/`null` after the
endpoint-specific success check. Rejected HTTP responses are normalized by
`@neuroscan/api-client` into `ApiError`; feature code must not duplicate that
conversion. Explicitly documented legacy/non-envelope endpoints are the only
exception and must be marked in their API service.

## Parallel execution / ownership

Use separate worktrees or isolated branches when possible. Declare exact allowed write paths. Feature agent owns its feature only. Integration/architecture owner owns shared barrels, tokens, root lockfile, dependency changes, app foundation, and CI. If a new generic component would help: write a **component promotion proposal**; do not auto-add it to `@neuroscan/ui`.

## Required end-of-task handoff

Use `docs/agent-governance/templates/AGENT_HANDOFF_TEMPLATE.md`; report changed files, reused APIs/components, cache decisions, perf decisions, unknowns, tests **actually executed**, and potential conflicts. Run applicable workspace tests, root tests/build/lint/typecheck when required by task and supported by current scripts. Never claim unrun browser checks or remote CI succeeded.

## Skill entry points (read explicitly if automatic discovery is unavailable)

- `docs/.agents/skills/neuroscan-feature-preflight/SKILL.md` — every feature or substantial change
- `docs/.agents/skills/neuroscan-ui-reuse/SKILL.md` — any UI or component creation request
- `docs/.agents/skills/neuroscan-cache-performance/SKILL.md` — query, cache, pagination, or performance decisions
- `docs/.agents/skills/neuroscan-handoff-review/SKILL.md` — completion/review
