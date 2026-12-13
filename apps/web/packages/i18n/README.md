# @neuroscan/i18n

Shared NeuroScan localization boundary for React applications.

## Contract

- Supported locales: `en-US` and `vi-VN`.
- Default locale: `en-US`.
- User selection is persisted under `neuroscan.language` in `localStorage`.
- `I18nProvider` supplies the initialized i18next instance to React.
- `useLocale` and `setLanguage` change the current locale.
- Apps pass `getCurrentLanguage` to `@neuroscan/api-client`, which sends the current locale as `Accept-Language` on every request.
- This package owns only shared `common.*` copy. App and business-feature resources stay in their owning app.

## Feature resources

Each app eagerly discovers `src/app/resource.ts` and
`src/features/*/resource.ts`. A feature resource exports both supported locales:

```ts
import { defineResources } from "@neuroscan/i18n";

export default defineResources({
  "en-US": {
    features: { feeExample: { title: "Fee example" } },
  },
  "vi-VN": {
    features: { feeExample: { title: "Ví dụ khoản phí" } },
  },
});
```

The app registry passes every discovered module to `registerResources`. The
registration boundary rejects locale-shape mismatches, duplicate leaf keys,
and attempts to register `common.*` outside this package. Adding a feature
resource must not require editing a central import list.

Do not hardcode user-facing text or accessible names when a translation key
exists. New business copy belongs to its feature; promote copy to `common.*`
only when it is genuinely business-agnostic and shared.
