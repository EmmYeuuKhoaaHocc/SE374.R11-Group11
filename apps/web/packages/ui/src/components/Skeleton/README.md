# Skeleton

`Skeleton` is intentionally hidden from assistive technology by default. Wrap it in a labelled `role="status"` region when a loading announcement is needed.

```tsx
<div role="status" aria-label="Loading school details">
  <Skeleton width="12rem" />
  <Skeleton shape="rounded" height="5rem" />
</div>
```
