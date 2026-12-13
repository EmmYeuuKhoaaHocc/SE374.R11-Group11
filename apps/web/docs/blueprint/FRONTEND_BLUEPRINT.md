# NeuroScan Frontend Blueprint

The Admin Portal `reference-records` feature is the official frontend
architecture reference for this wave. It is deliberately synthetic and is not
a real NeuroScan business feature or an official Backend endpoint.

## What to copy

- Keep feature-owned API services, query-key factories, hooks, pages, and
  presentation components together.
- Export a self-contained `manifest.ts` so the existing feature registry can
  discover lazy routes and navigation without a central route edit.
- Use the existing Axios client and shared `ApiResponse<T>` and page
  pagination contracts. Keep the global transport response unchanged, then
  call `unwrap(response.data, response.status)` in the feature API service
  before returning endpoint data to hooks and pages. Do not access ad-hoc
  shapes such as `response.user` or `response.data.user`.
- Use `@neuroscan/i18n` for the current locale, translation resources, and React
  provider. Feature navigation metadata should reference translation keys when
  its label is user-facing.
- Keep DataTable state in the feature: page, page size, search, filters, and
  controlled sorting belong in query keys and are sent to the server.
- Use TanStack Query for server state and invalidate affected list/detail keys
  after mutations.
- Use native-labelled shared controls, validation messages, disabled submit
  states, and `ConfirmDialog` for destructive actions.
- Add translation keys for every user-facing string, accessible name, error,
  and status message. Do not hardcode copy when the i18n path exists.
- Feature API requests use the current locale through `Accept-Language` when
  the Backend returns localized responses. Include locale in query/cache
  identity whenever response data depends on it.
- Prefer suitable Backend-provided messages. Use safe frontend fallbacks for
  transport, timeout, and invalid-response failures and do not toast every
  request automatically.
- Test the API boundary, pagination/filter behavior, mutation behavior,
  routing, loading/error/empty states, accessibility semantics, and both
  `en-US` and `vi-VN` when UI or localized API behavior changes.

## What is demonstration-only

The `reference-records` fields, seed data, `/__neuroscan_reference_mocks__/`
namespace, MSW handlers, generated `public/mockServiceWorker.js`, and
`VITE_ENABLE_REFERENCE_RECORDS_MOCKS` flag are local reference infrastructure
only. Do not copy them into production features, infer Backend DTOs from them,
or enable the mock in a production build. The normal production Admin build
excludes the reference route chunks; the worker file is retained as an inert
public artifact for the local development workflow, but production code never
starts it or depends on it. Replace the demonstration transport with confirmed
NeuroScan Backend contracts for real features.

## Directory responsibilities

- `manifest.ts`: feature identity, lazy route declarations, and navigation.
- `api/`: endpoint-local DTO use and calls through the shared Axios client.
- `hooks/`: query keys, queries, mutations, and cache invalidation.
- `components/`: feature presentation and form behavior using `@neuroscan/ui`.
- `pages/`: route composition and navigation decisions.
- `mocks/`: opt-in local transport replacement for this reference only.

## Pagination and sorting

The list sends one-based page number, page size, search, status, sort key, and
sort direction to the server. The server returns the shared page metadata
shape. DataTable only renders the returned page and reports user requests; it
does not slice, sort, or fetch data. Keep page-based and cursor-based contracts
explicit at usage sites.

## Starting a new feature

Begin with the confirmed Backend endpoint and response contract. Add a
feature-local manifest, API service, query keys/hooks, pages, and tests. Reuse
the existing app QueryClient and shared UI components. Add a local mock only if
the team approves it as an explicitly opt-in development/testing boundary.
Every feature must define its translation keys and follow the mandatory
accessible UI and Playwright contract in `docs/ui/ACCESSIBLE_UI_PLAYWRIGHT.md`.
