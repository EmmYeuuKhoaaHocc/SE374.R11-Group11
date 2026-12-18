# Toast
`ToastProvider` exposes a small shadcn-style notification surface for transient feedback.
```tsx
<ToastProvider>
<App />
</ToastProvider>
```
Call `useToast().toast({ title, description, variant })` from any descendant. Toasts are rendered in a portal, announced through a live region, auto-dismissed, and manually dismissible.