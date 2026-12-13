# Link and ExternalLink

Use `Link` for native navigation and `ExternalLink` for a native anchor pointing outside the current application. Both preserve normal anchor attributes and refs. `ExternalLink` does not open a new tab unless `openInNewTab` is set.

```tsx
<Link href="/schools">School directory</Link>
<ExternalLink href="https://example.com" openInNewTab>Official guidance</ExternalLink>
```
