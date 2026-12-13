# `@neuroscan/ui`

The NeuroScan shared UI foundation is a business-agnostic React package for the Admin Portal and E-Service.

## Current foundation

- Public stylesheet: `@neuroscan/ui/styles.css`
- Semantic `--ns-*` CSS custom properties in `src/styles/tokens.css`
- Minimal reset and global typography/focus/reduced-motion defaults
- Vitest + jsdom + React Testing Library + user-event/jest-dom test harness

Import the stylesheet once from each application entrypoint, before the app's semantic theme overrides:

```ts
import "@neuroscan/ui/styles.css";
import "./styles/theme.css";
```

Portal themes may override semantic variables in `src/styles/theme.css`; shared components must consume semantic tokens and CSS Modules, not portal-specific selectors or raw palette values.

Consumers must use named exports from `@neuroscan/ui`, never internal `src/` paths.

## Shared UI localization

`@neuroscan/i18n` automatically adapts the existing `react-i18next` instance when an app uses `I18nProvider`. Built-in labels in `Spinner`, `Pagination`, `DataTable`, `Dialog`, `ConfirmDialog`, and `Breadcrumb` then follow the active locale without passing `t()` to every component.

```tsx
<I18nProvider>
  <App />
</I18nProvider>
```

Applications can add a global override without replacing the i18n provider. Nested providers merge with the active locale configuration:

```tsx
import { UiLocalizationProvider } from "@neuroscan/ui";

<UiLocalizationProvider
  config={{
    messages: {
      pagination: {
        navigation: "Result pages",
      },
    },
  }}
>
  <App />
</UiLocalizationProvider>
```

Explicit component props win over global configuration:

```tsx
<Pagination
  page={page}
  totalPages={totalPages}
  onPageChange={setPage}
  labels={{ navigation: "School result pages", page: (value) => `Open page ${value}` }}
/>
```

The localization precedence is: component props, nearest global UI configuration, active application locale, then safe English fallbacks. Use `useUiLocalization()` when a composed application pattern needs locale-aware formatting:

```tsx
const { formatters } = useUiLocalization();

formatters.number(12500); // locale-aware number
formatters.date(new Date()); // locale-aware date
formatters.currency(12500, "SGD"); // locale-aware currency
```

## Form and table accessibility

Native controls keep their native keyboard and form behavior. `TextField`,
`Textarea`, `Select`, and `Checkbox` forward refs and automatically connect
their label, hint, and error content. `FormField` does the same for a single
custom control child:

```tsx
<FormField label="School code" hint="Use the official code" error={error} required>
  <input value={code} onChange={(event) => setCode(event.target.value)} />
</FormField>
```

`DataTable` provides a localized table caption when `caption` is omitted,
exposes `aria-sort` for sortable columns, and announces the active sort to
assistive technology. Supply `caption` when a screen-specific table name is
more appropriate.

## Essential layout and feedback primitives

- `Link` and `ExternalLink` preserve native anchor behavior. `ExternalLink` only adds `noopener noreferrer` when `openInNewTab` is explicitly enabled.
- `Divider` renders a semantic separator by default and supports a decorative mode.
- `DescriptionList` (also exported as `KeyValueList`) renders semantic `dl`/`dt`/`dd` label/value pairs.
- `Skeleton` is `aria-hidden` by default and respects `prefers-reduced-motion`; place it in a labelled `role="status"` region when loading should be announced.
- `ButtonGroup` lays out related buttons without changing their native behavior.
- `FormErrorSummary` renders localized headings and field links/callbacks. Its heading follows component override, global localization, then the safe fallback precedence:

```tsx
<FormErrorSummary
  focusOnMount
  errors={[
    { id: "name", fieldId: "school-name", message: "School name is required" },
  ]}
/>
```

All new primitives accept `className`, native attributes, and forwarded refs. See each component directory README for the focused API example.

## Form, interaction, and specialized controls

The same package also provides `FileUpload`, `SearchInput`, `PasswordInput`,
`NumberInput`, `Accordion`, `Tooltip`, `Drawer`, `Popover`, `DropdownMenu`,
`Switch`, `DatePicker`, `DateRangePicker`, `TimePicker`, `Combobox`,
`MultiSelect`, `CurrencyInput`, and `Stepper`.

Native-first controls preserve browser behavior and expose predictable values:
dates use `YYYY-MM-DD`, times use `HH:mm`, and currency emits numeric values
while formatting with `Intl.NumberFormat`. Complex controls expose keyboard
state through ARIA combobox/listbox/menu/disclosure semantics. Built-in labels,
empty messages, clear actions, validation copy, and status copy use the shared
localization contract and can be overridden through `UiLocalizationProvider`.
