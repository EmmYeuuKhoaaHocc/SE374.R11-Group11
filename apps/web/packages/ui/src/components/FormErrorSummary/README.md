# FormErrorSummary

Render it after a failed submit. Give each error a stable `id` and either `fieldId`, `href`, or `onSelect` so users can reach the invalid control.

```tsx
<FormErrorSummary
  errors={[{ id: "name", fieldId: "school-name", message: "School name is required" }]}
  focusOnMount
/> 
```
