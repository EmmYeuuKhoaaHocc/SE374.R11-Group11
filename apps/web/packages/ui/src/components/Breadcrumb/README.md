# Breadcrumb

`Breadcrumb` renders a semantic `nav` landmark and ordered list. It does not navigate or depend on a router.

```tsx
<Breadcrumb
  items={[
    { label: "Home", href: "/" },
    { label: "Requests", href: "/requests" },
    { label: "EDU-001", current: true },
  ]}
/>
```

Pass `linkComponent` when a consuming app owns a router link adapter. The adapter receives `href`, `className`, and `children`; the current item is rendered as a non-link with `aria-current="page"`.
