# IconButton

`IconButton` is for actions whose visual content is an icon. It requires `aria-label` so the action remains discoverable to assistive technology.

```tsx
<IconButton aria-label="Refresh" onClick={refresh}>
  <RefreshIcon aria-hidden="true" />
</IconButton>
```

Props extend native `button` attributes. `isLoading` disables interaction and exposes `aria-busy`.
