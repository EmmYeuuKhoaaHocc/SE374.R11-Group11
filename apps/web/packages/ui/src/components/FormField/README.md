# FormField

`FormField` is a layout wrapper for custom controls. It renders a label, hint, and error message without imposing control state or business behavior.

```tsx
<FormField id="reference" label="Reference" error={error}>
  <CustomControl id="reference" aria-describedby="reference-error" />
</FormField>
```

Native field components wire their own description relationships automatically.
