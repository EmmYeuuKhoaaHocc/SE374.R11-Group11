# Button

`Button` is a native button with semantic variants, sizes, optional icon slots, and loading protection.

```tsx
<Button variant="primary" isLoading={saving} onClick={save}>
  Save
</Button>
```

Props extend native `button` attributes. `type` defaults to `button`; use `type="submit"` explicitly in forms. `isLoading` disables the button and sets `aria-busy="true"`.
