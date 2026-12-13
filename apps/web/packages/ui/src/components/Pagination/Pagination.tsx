import { forwardRef, type ComponentPropsWithRef } from "react";

import { useUiLocalization } from "../../localization";
import styles from "./Pagination.module.css";

export interface PaginationProps extends Omit<ComponentPropsWithRef<"nav">, "children"> {
  /** The current one-based page. */
  page: number;
  /** The total number of pages. Zero renders an inactive control set. */
  totalPages: number;
  /** Called only when an enabled control requests a different page. */
  onPageChange: (page: number) => void;
  /** Number of numbered pages to display, including first and last where possible. */
  visiblePageCount?: number;
  /** Render first and last page controls in addition to previous and next. */
  showFirstLast?: boolean;
  /** Disable all controls without changing the controlled page. */
  disabled?: boolean;
  /** Disable controls while a parent request is pending. */
  isLoading?: boolean;
  /** Optional custom labels for the navigation controls. */
  labels?: Partial<PaginationLabels>;
}

export interface PaginationLabels {
  previous: string;
  next: string;
  first: string;
  last: string;
  navigation: string;
  /** Accessible label for a numbered page button. */
  page?: (page: number) => string;
}

type PageItem = number | "ellipsis-start" | "ellipsis-end";

function getPageItems(currentPage: number, totalPages: number, visiblePageCount: number): PageItem[] {
  if (totalPages <= 0) return [];
  if (totalPages <= visiblePageCount) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const siblingCount = Math.max(1, Math.floor((visiblePageCount - 3) / 2));
  let start = Math.max(2, currentPage - siblingCount);
  let end = Math.min(totalPages - 1, currentPage + siblingCount);

  if (currentPage <= siblingCount + 2) {
    start = 2;
    end = Math.min(totalPages - 1, visiblePageCount - 1);
  } else if (currentPage >= totalPages - siblingCount - 1) {
    start = Math.max(2, totalPages - visiblePageCount + 2);
    end = totalPages - 1;
  }

  const items: PageItem[] = [1];
  if (start > 2) items.push("ellipsis-start");
  for (let page = start; page <= end; page += 1) items.push(page);
  if (end < totalPages - 1) items.push("ellipsis-end");
  items.push(totalPages);
  return items;
}

function clampPage(page: number, totalPages: number) {
  if (totalPages <= 0) return 0;
  return Math.min(Math.max(Math.trunc(page) || 1, 1), totalPages);
}

/** A controlled, accessible pagination navigation. It never slices or fetches data. */
export const Pagination = forwardRef<HTMLElement, PaginationProps>(function Pagination({
  "aria-label": ariaLabel,
  className,
  disabled = false,
  isLoading = false,
  labels: customLabels,
  page,
  showFirstLast = false,
  totalPages,
  visiblePageCount = 5,
  onPageChange,
  ...props
}, ref) {
  const localized = useUiLocalization();
  const labels = { ...localized.messages.pagination, ...customLabels };
  const safeTotalPages = Math.max(0, Math.trunc(totalPages) || 0);
  const currentPage = clampPage(page, safeTotalPages);
  const controlsDisabled = disabled || isLoading || safeTotalPages === 0;
  const items = getPageItems(currentPage, safeTotalPages, Math.max(3, Math.trunc(visiblePageCount) || 5));
  const classes = [styles.root, className].filter(Boolean).join(" ");

  const changePage = (nextPage: number) => {
    if (controlsDisabled || nextPage < 1 || nextPage > safeTotalPages || nextPage === currentPage) return;
    onPageChange(nextPage);
  };

  const renderButton = (label: string, targetPage: number, kind: "first" | "previous" | "next" | "last") => {
    const isDisabled = controlsDisabled || targetPage < 1 || targetPage > safeTotalPages || targetPage === currentPage;
    return (
      <li key={kind}>
        <button
          type="button"
          className={styles.control}
          disabled={isDisabled}
          aria-label={label}
          onClick={() => changePage(targetPage)}
        >
          {label}
        </button>
      </li>
    );
  };

  return (
    <nav
      {...props}
      ref={ref}
      className={classes}
      aria-label={ariaLabel ?? labels.navigation}
      aria-busy={isLoading || undefined}
    >
      <ul className={styles.list}>
        {showFirstLast ? renderButton(labels.first, 1, "first") : null}
        {renderButton(labels.previous, currentPage - 1, "previous")}
        {items.map((item) => {
          if (typeof item !== "number") {
            return (
              <li key={item} className={styles.ellipsis} aria-hidden="true">
                …
              </li>
            );
          }

          const isCurrent = item === currentPage;
          return (
            <li key={item}>
              <button
                type="button"
                className={[styles.page, isCurrent ? styles.current : ""].filter(Boolean).join(" ")}
                disabled={controlsDisabled || isCurrent}
                aria-label={labels.page?.(item) ?? localized.messages.pagination.page(item)}
                aria-current={isCurrent ? "page" : undefined}
                onClick={() => changePage(item)}
              >
                {item}
              </button>
            </li>
          );
        })}
        {renderButton(labels.next, currentPage + 1, "next")}
        {showFirstLast ? renderButton(labels.last, safeTotalPages, "last") : null}
      </ul>
    </nav>
  );
});

