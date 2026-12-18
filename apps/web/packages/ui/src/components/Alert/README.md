# Alert

`Alert` communicates a status or attention message through semantic roles, visible text, and tone-specific styling.

```tsx
<Alert tone="error" heading="Unable to save">
  Try again later.
</Alert>
```

Errors and warnings default to `role="alert"`; neutral, informational, and success messages default to `role="status"`.
