# ConfirmDialog

`ConfirmDialog` is an accessible destructive-or-neutral confirmation surface backed by Radix AlertDialog.

```tsx
<ConfirmDialog
  title="Delete draft?"
  description="This action cannot be undone."
  destructive
  trigger={<Button variant="danger">Delete</Button>}
  onConfirm={deleteDraft}
/>
```

`onConfirm` may be synchronous or asynchronous. The dialog closes only after it resolves successfully. While pending, confirm and cancel actions are disabled and Escape dismissal is blocked; AlertDialog also prevents outside dismissal. Rejected confirmations keep the dialog open and show `confirmError` or a generic retry message.

Use `open`/`onOpenChange` for controlled state or `defaultOpen` for uncontrolled state. `isConfirming` can represent async work owned by a parent.
