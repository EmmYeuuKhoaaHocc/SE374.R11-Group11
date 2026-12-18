# Pagination

`Pagination` is a controlled, one-based navigation primitive. It only reports requested pages; a parent owns data fetching, slicing, and loading state.

```tsx
<Pagination page={page} totalPages={12} onPageChange={setPage} showFirstLast />
```

Use `isLoading` or `disabled` while the parent is changing pages. Page buttons use native buttons and expose `aria-current="page"` for the active page.
