# RadioGroup

`RadioGroup` uses a native radio set inside a `fieldset` and `legend`, with controlled and uncontrolled value support.

```tsx
<RadioGroup
  name="contact"
  label="Preferred contact"
  options={[{ value: "email", label: "Email" }, { value: "phone", label: "Phone" }]}
  value={contact}
  onValueChange={setContact}
/>
```

Each option has a `value`, `label`, and optional `disabled` flag.
