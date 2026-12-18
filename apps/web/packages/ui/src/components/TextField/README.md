# TextField

`TextField` keeps the native input behavior while providing an associated label, hint, validation message, and invalid state.

```tsx
<TextField
  label="Reference"
  value={reference}
  onChange={(event) => setReference(event.target.value)}
  error={error}
/>
```

Props extend native `input` attributes. Pass `id` when another element needs to reference the field.
