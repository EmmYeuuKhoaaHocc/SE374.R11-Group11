# Dialog

`Dialog` is a controlled or uncontrolled modal surface backed by Radix Dialog. It provides focus trapping, focus restoration, Escape handling, portal rendering, overlay dismissal, and accessible title/description relationships.

```tsx
<Dialog
  title="Edit profile"
  description="Update your details."
  trigger={<Button>Edit</Button>}
>
  <ProfileForm />
</Dialog>
```

Use `open` and `onOpenChange` for controlled state, or `defaultOpen` for uncontrolled state. The built-in close button can be disabled with `showCloseButton={false}` when the body supplies its own close action.
