# DataTable

`DataTable<T>` is a presentational composite for server-driven data. It renders the supplied `rows` exactly as provided and reports sort, page, and page-size requests to its parent. It never fetches, filters, slices, or owns query state.

```tsx
type Request = { id: string; reference: string; status: string };

<DataTable<Request>
  rows={requests}
  getRowKey={(row) => row.id}
  columns={[
    { id: "reference", header: "Reference", sortKey: "reference", cell: (row) => row.reference },
    { id: "status", header: "Status", cell: (row) => row.status },
  ]}
  sort={sort}
  onSort={setSort}
  pagination={{ page, pageSize, totalItems, totalPages, onPageChange: setPage }}
/>
```

Set `loading` while the requested page is pending; skeleton rows replace supplied rows so stale data is not presented as the new page. Set `refreshing` when existing rows remain intentionally visible during a refresh.
