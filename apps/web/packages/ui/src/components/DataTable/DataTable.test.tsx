import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DataTable, type DataTableColumn } from "./index";
import styles from "./DataTable.module.css";

interface RequestRow {
  id: string;
  reference: string;
  status: string;
}

const columns: DataTableColumn<RequestRow>[] = [
  { id: "reference", header: "Reference", sortKey: "reference", cell: (row) => row.reference },
  { id: "status", header: "Status", cell: (row) => row.status },
];

const rows: RequestRow[] = [
  { id: "1", reference: "EDU-001", status: "Open" },
  { id: "2", reference: "EDU-002", status: "Closed" },
];

describe("DataTable", () => {
  it("renders supplied rows and reports legacy first-click DESC sorting", async () => {
    const user = userEvent.setup();
    const onSort = vi.fn();
    render(<DataTable rows={rows} columns={columns} getRowKey={(row) => row.id} onSort={onSort} />);

    expect(screen.getByRole("cell", { name: "EDU-001" })).toBeVisible();
    expect(screen.getByRole("table", { name: "Data table" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Sort by Reference" }));
    expect(onSort).toHaveBeenLastCalledWith({ key: "reference", direction: "DESC" });
  });

  it("announces the active sort with a localized status", () => {
    render(
      <DataTable
        rows={rows}
        columns={columns}
        getRowKey={(row) => row.id}
        sort={{ key: "reference", direction: "ASC" }}
        onSort={() => undefined}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Sorted by Reference, ascending");
  });

  it("applies bold styling to a configured column", () => {
    render(
      <DataTable
        rows={rows}
        columns={[
          { id: "reference", header: "Reference", cell: (row) => row.reference, bold: true },
          { id: "status", header: "Status", cell: (row) => row.status },
        ]}
        getRowKey={(row) => row.id}
      />,
    );

    expect(screen.getByRole("columnheader", { name: "Reference" })).toHaveClass(
      styles.boldColumn,
    );
    expect(screen.getByRole("cell", { name: "EDU-001" })).toHaveClass(
      styles.boldColumn,
    );
    expect(screen.getByRole("cell", { name: "Open" })).not.toHaveClass(
      styles.boldColumn,
    );
  });

  it("toggles an active sort and exposes aria-sort", async () => {
    const user = userEvent.setup();
    const onSort = vi.fn();
    render(
      <DataTable
        rows={rows}
        columns={columns}
        getRowKey={(row) => row.id}
        sort={{ key: "reference", direction: "DESC" }}
        onSort={onSort}
      />,
    );

    expect(screen.getByRole("columnheader", { name: /Reference/ })).toHaveAttribute("aria-sort", "descending");
    await user.click(screen.getByRole("button", { name: "Sort by Reference" }));
    expect(onSort).toHaveBeenLastCalledWith({ key: "reference", direction: "ASC" });
  });

  it("replaces rows with loading skeletons and supports page-size callbacks", async () => {
    const user = userEvent.setup();
    const onPageSizeChange = vi.fn();
    const { rerender } = render(
      <DataTable
        rows={rows}
        columns={columns}
        getRowKey={(row) => row.id}
        loading
        pagination={{ page: 1, pageSize: 10, totalItems: 20, totalPages: 2, onPageChange: vi.fn(), onPageSizeChange }}
      />,
    );

    expect(screen.queryByText("EDU-001")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Loading…");
    rerender(
      <DataTable
        rows={rows}
        columns={columns}
        getRowKey={(row) => row.id}
        pagination={{ page: 1, pageSize: 10, totalItems: 20, totalPages: 2, onPageChange: vi.fn(), onPageSizeChange }}
      />,
    );
    await user.selectOptions(screen.getByRole("combobox", { name: "Rows per page" }), "25");
    expect(onPageSizeChange).toHaveBeenCalledWith(25);
  });

  it("renders error retry and empty states", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const { rerender } = render(
      <DataTable rows={[]} columns={columns} getRowKey={(row) => row.id} error="Network unavailable" onRetry={onRetry} />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Network unavailable");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();

    rerender(<DataTable rows={[]} columns={columns} getRowKey={(row) => row.id} emptyMessage="Nothing here" />);
    expect(screen.getByRole("status")).toHaveTextContent("Nothing here");
  });
});
