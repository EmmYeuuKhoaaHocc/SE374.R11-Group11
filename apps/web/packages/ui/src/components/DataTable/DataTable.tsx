import { forwardRef, type ForwardedRef, type ReactElement, type ReactNode, type Ref } from "react";

import { useUiLocalization } from "../../localization";
import { Alert } from "../Alert";
import { Button } from "../Button";
import { Body, Caption, Cell, Head, Header, Row, Table } from "../Table";
import { Pagination, type PaginationLabels } from "../Pagination";
import styles from "./DataTable.module.css";

export type TableSortDirection = "ASC" | "DESC";

export interface DataTableSort {
  key: string;
  direction: TableSortDirection;
}

export interface DataTableColumn<T> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  sortKey?: string;
  align?: "left" | "center" | "right";
  width?: string;
  bold?: boolean;
}

export interface DataTablePagination {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
}

export interface DataTableLabels {
  caption?: string;
  sortBy: (header: string) => string;
  sortStatus?: (header: string, direction: TableSortDirection) => string;
  /** Legacy per-table override for numbered page labels. */
  goToPage?: (page: number) => string;
  loading: string;
  refreshing: string;
  errorHeading: string;
  retry: string;
  rowsPerPage: string;
  total: (count: number) => string;
  pagination: Partial<PaginationLabels>;
}

export interface DataTableProps<T> {
  className?: string;
  rows: readonly T[];
  columns: readonly DataTableColumn<T>[];
  getRowKey: (row: T) => string;
  header?: ReactNode;
  sort?: DataTableSort;
  onSort?: (sort: DataTableSort) => void;
  pagination?: DataTablePagination;
  loading?: boolean;
  refreshing?: boolean;
  error?: string | null;
  onRetry?: () => void;
  labels?: Partial<DataTableLabels>;
  emptyMessage?: string;
  emptyDescription?: string;
  caption?: string;
  pageSizeOptions?: readonly number[];
}

const DEFAULT_PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

function nextSortDirection(sort: DataTableSort | undefined, key: string): TableSortDirection {
  if (sort?.key !== key) return "DESC";
  return sort.direction === "DESC" ? "ASC" : "DESC";
}

function SortIcon({ direction }: { direction?: TableSortDirection }) {
  const path = direction === "ASC"
    ? "m5 11 3-3 3 3m-3-3v7"
    : direction === "DESC"
      ? "m5 9 3 3 3-3m-3 3V5"
      : "m5 8 3-3 3 3M5 12l3 3 3-3";
  return <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d={path} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.4" /></svg>;
}

/**
 * A generic server-driven table. It renders supplied rows exactly as provided;
 * sorting, pagination, filtering, and data fetching remain parent concerns.
 */
function DataTableInner<T>({
  className,
  caption,
  columns,
  emptyDescription,
  emptyMessage,
  error,
  getRowKey,
  header,
  labels: customLabels,
  loading = false,
  onRetry,
  onSort,
  pagination,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  refreshing = false,
  rows,
  sort,
}: DataTableProps<T>, ref: ForwardedRef<HTMLDivElement>) {
  const localized = useUiLocalization();
  const labels = { ...localized.messages.dataTable, ...customLabels };
  const paginationLabels = {
    ...localized.messages.pagination,
    ...customLabels?.pagination,
    page: customLabels?.pagination?.page ?? customLabels?.goToPage ?? localized.messages.pagination.page,
  };
  const resolvedCaption = caption ?? labels.caption ?? localized.messages.dataTable.caption ?? "Data table";
  const activeSortColumn = sort
    ? columns.find((column) => (column.sortKey ?? column.id) === sort.key)
    : undefined;
  const sortStatus = labels.sortStatus ?? localized.messages.dataTable.sortStatus;
  const sortAnnouncement = activeSortColumn && sort
    ? sortStatus?.(activeSortColumn.header, sort.direction)
    : undefined;
  const resolvedEmptyMessage = emptyMessage ?? localized.messages.dataTable.emptyMessage;
  const resolvedEmptyDescription = emptyDescription ?? localized.messages.dataTable.emptyDescription;
  const renderHeader = () => (
    <Header>
      <Row>
        {columns.map((column) => {
          const key = column.sortKey ?? column.id;
          const isSortable = Boolean(column.sortKey) && Boolean(onSort);
          const isActive = sort?.key === key;
          const ariaSort = isSortable
            ? isActive
              ? sort?.direction === "ASC" ? "ascending" : "descending"
              : "none"
            : undefined;

          return (
            <Head
              key={column.id}
              className={column.bold ? styles.boldColumn : undefined}
              scope="col"
              aria-sort={ariaSort}
              data-align={column.align}
              style={{ width: column.width }}
            >
              {isSortable ? (
                <button
                  type="button"
                  className={styles.sortButton}
                  aria-label={labels.sortBy(column.header)}
                  onClick={() => onSort?.({ key, direction: nextSortDirection(sort, key) })}
                >
                  <span>{column.header}</span>
                  <span className={styles.sortIndicator} aria-hidden="true">
                    <SortIcon direction={isActive ? sort?.direction : undefined} />
                  </span>
                </button>
              ) : column.header}
            </Head>
          );
        })}
      </Row>
    </Header>
  );

  const renderRows = () => {
    if (loading) {
      const skeletonCount = Math.max(3, Math.min(5, pagination?.pageSize || 3));
      return Array.from({ length: skeletonCount }, (_, rowIndex) => (
        <Row key={`skeleton-${rowIndex}`} aria-hidden="true">
          {columns.map((column) => (
            <Cell
              key={column.id}
              className={column.bold ? styles.boldColumn : undefined}
              data-align={column.align}
            >
              <span className={styles.skeleton} />
            </Cell>
          ))}
        </Row>
      ));
    }

    if (rows.length === 0) {
      return (
        <Row>
          <Cell className={styles.emptyCell} colSpan={Math.max(1, columns.length)}>
            <div className={styles.emptyState} role="status">
              <strong>{resolvedEmptyMessage}</strong>
              <span>{resolvedEmptyDescription}</span>
            </div>
          </Cell>
        </Row>
      );
    }

    return rows.map((row) => (
      <Row key={getRowKey(row)}>
        {columns.map((column) => (
          <Cell
            key={column.id}
            className={column.bold ? styles.boldColumn : undefined}
            data-align={column.align}
          >
            {column.cell(row)}
          </Cell>
        ))}
      </Row>
    ));
  };

  return (
    <div ref={ref} className={[styles.root, className].filter(Boolean).join(" ")}>
      {header ? <div className={styles.header}>{header}</div> : null}
      {error ? (
        <div className={styles.errorState}>
          <Alert tone="error" heading={labels.errorHeading}>
            <p>{error}</p>
            {onRetry ? <Button type="button" variant="outline" onClick={onRetry}>{labels.retry}</Button> : null}
          </Alert>
        </div>
      ) : (
        <>
          {loading ? <div className={styles.status} role="status">{labels.loading}…</div> : null}
          {!loading && refreshing ? <div className={styles.status} role="status">{labels.refreshing}…</div> : null}
          {sortAnnouncement ? <div className={styles.srOnly} role="status" aria-live="polite" aria-atomic="true">{sortAnnouncement}</div> : null}
          <Table>
            <Caption>{resolvedCaption}</Caption>
            {renderHeader()}
            <Body>{renderRows()}</Body>
          </Table>
          {pagination ? (
            <div className={styles.paginationArea}>
              {pagination.onPageSizeChange ? (
                <label className={styles.pageSizeControl}>
                  <span>{labels.rowsPerPage}</span>
                  <select
                    value={pagination.pageSize}
                    disabled={loading}
                    onChange={(event) => pagination.onPageSizeChange?.(Number(event.target.value))}
                  >
                    {pageSizeOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                </label>
              ) : null}
              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                onPageChange={pagination.onPageChange}
                disabled={loading}
                isLoading={loading}
                labels={paginationLabels}
              />
              <span className={styles.totalItems}>{labels.total(pagination.totalItems)}</span>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

export const DataTable = forwardRef(DataTableInner) as <T>(
  props: DataTableProps<T> & { ref?: Ref<HTMLDivElement> },
) => ReactElement | null;
