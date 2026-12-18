# Accessible UI and Playwright Requirements

**Status:** Mandatory project requirement for every UI task.

This document turns the QA guide for accessible UI and Playwright into an implementation and review contract. It applies whenever an Agent creates or changes a page, component, form, dialog, table, navigation pattern, loading state, validation state, or UI test.

The QA guide defines accessibility and Playwright behavior. Project localization and API language headers are additional requirements because user-facing UI and backend responses must remain consistent across locales.

## Native-first semantics

- Prefer native HTML elements and browser behavior: `button`, `a`, `input`, `label`, `select`, `fieldset`, `legend`, `dialog`, and `table`.
- Do not make a `div` or `span` clickable when a native control is appropriate.
- Use landmarks and headings to expose the page structure. Use ARIA only when native semantics cannot express the required behavior.
- Do not replace a native `select` with a custom combobox unless the product requirement genuinely needs behavior that native select cannot provide.

## Names, labels, and descriptions

- Every interactive control and landmark must have a clear accessible name.
- Every form field must have a visible, correctly associated label where applicable.
- Associate help text, validation text, and error text with the field through `aria-describedby` when the text describes that field.
- Keep the accessible name concise and action-oriented. Do not use placeholder text as the only label.
- User-facing text, accessible names, dialog titles, hints, and validation messages must use the project i18n keys rather than hardcoded strings.

## State and interaction contract

Keep UI state synchronized with native state or the matching ARIA state:

- `disabled` for unavailable controls;
- `checked` for checkbox, radio, and switch state;
- `selected` for selected options or tabs;
- `expanded` for disclosure, menu, and combobox state;
- `invalid` for invalid fields;
- `current` for the current navigation or step context.

Custom widgets are allowed only when they implement the complete keyboard, focus, naming, state, and announcement behavior expected for their pattern. Define and test the supported keys, focus movement, activation, dismissal, and restoration behavior before implementation.

Repeated actions must retain item context. Prefer a scoped row/card locator or an accessible name that includes the item name, such as `Delete {record name}`, instead of many identical unlabeled buttons.

### Dialogs

A dialog must have an accessible title and an appropriate description when needed. It must:

- move focus into the dialog;
- keep keyboard focus within the dialog while it is modal;
- support Escape when the product interaction allows dismissal;
- restore focus to the invoking element after close;
- expose the correct modal state and `aria-labelledby`/`aria-describedby` relationships.

### Tables

Tables must expose a caption or another clear accessible name, use header cells with the correct `scope`, and preserve row/column semantics. Do not use a table for layout.

### Loading and errors

- Use `role="status"` or an equivalent status pattern for non-urgent loading and progress updates.
- Use `role="alert"` for important, user-actionable errors that must be announced immediately.
- Do not turn a large page region into a live region. Keep announcements short and targeted.
- Loading, error, empty, validation, and success states must remain understandable without relying on color alone.

## Playwright locator and assertion policy

Prefer resilient user-facing locators in this order:

1. `getByRole` with an accessible name;
2. `getByLabel` for form fields;
3. other semantic or visible user-facing locators where appropriate;
4. `data-testid` only when the element cannot be reliably located by semantics.

Use web-first assertions and wait for observable UI state. Do not use CSS classes, XPath, DOM position, array indexes, or fixed timeouts as the primary way to locate or synchronize with UI.

When testing repeated content, scope the locator to the relevant item and assert the item's name or state. Test the user-visible contract: role, name, label, state, keyboard behavior, focus behavior, and meaningful status or error text.

## `data-testid` exception policy

`data-testid` is an exception, not a default locator strategy. It is acceptable only when a stable semantic locator is unavailable or ambiguous after the component's accessible contract has been reviewed.

Every test ID must use this format:

```text
{component}-{purpose}[-{stable-key}]
```

Examples: `user-table-empty-state`, `user-row-delete-42`.

The preflight and handoff must record why each new test ID is needed. Do not encode CSS, DOM position, array indexes, or transient copy in a test ID.

## i18n and API language integration

- Add translation keys for all user-facing copy, including accessible names, hints, status text, dialog copy, and validation messages.
- Test UI changes with the locales relevant to the feature. The supported contract is `en-US` and `vi-VN` unless the feature explicitly documents another scope.
- Requests to a backend endpoint that returns localized messages must send the current locale in the `Accept-Language` header. The contract may be represented as `"language": "vi-VN" | "en-US"` in the request configuration/domain model, but the HTTP header is the transport requirement.
- If a query or cache entry contains localized response data, include locale in its identity or otherwise prove that cross-locale data cannot be reused incorrectly.

## Definition of done

A UI task is complete only when:

- the Agent has read this guide and recorded the required preflight;
- controls and landmarks use appropriate semantics and have accessible names;
- important state, keyboard, focus, loading, error, empty, and validation behavior is implemented and tested;
- copy and accessible text use i18n keys;
- backend requests send the current locale when the contract applies;
- Playwright tests prefer role/name/label locators and document every test ID exception;
- the handoff records actual test commands and browser verification status, or explicitly says `NOT TESTED`.
