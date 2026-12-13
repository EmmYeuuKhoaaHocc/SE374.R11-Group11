# DescriptionList

Use `DescriptionList` for semantic label/value summaries. Values accept any React node, so links, badges, and translated content remain customizable.

```tsx
<DescriptionList items={[
  { label: "Status", value: <Badge tone="success">Approved</Badge> },
  { label: "Owner", value: "Education Department" },
]} />
```
