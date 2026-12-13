# Select

`Select` intentionally uses the native HTML select for reliable keyboard and assistive-technology behavior.

```tsx
<Select label="Status" value={status} onChange={handleChange}>
  <option value="open">Open</option>
  <option value="closed">Closed</option>
</Select>
```

Props extend native `select` attributes and include the shared label, hint, and error contract.
