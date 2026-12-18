import {
  forwardRef,
  type ComponentPropsWithRef,
} from "react";

import styles from "./Table.module.css";

export interface TableProps extends ComponentPropsWithRef<"table"> {
  /** Optional class for the horizontal-scroll container. */
  wrapperClassName?: string;
}

export type HeaderProps = ComponentPropsWithRef<"thead">;
export type BodyProps = ComponentPropsWithRef<"tbody">;
export type RowProps = ComponentPropsWithRef<"tr">;
export type HeadProps = ComponentPropsWithRef<"th">;
export type CellProps = ComponentPropsWithRef<"td">;
export type CaptionProps = ComponentPropsWithRef<"caption">;

/** A semantic table with a responsive horizontal-scroll wrapper. */
export const Table = forwardRef<HTMLTableElement, TableProps>(function Table(
  { className, wrapperClassName, ...props },
  ref,
) {
  return (
    <div className={[styles.wrapper, wrapperClassName].filter(Boolean).join(" ")}>
      <table ref={ref} className={[styles.table, className].filter(Boolean).join(" ")} {...props} />
    </div>
  );
});

export const Header = forwardRef<HTMLTableSectionElement, HeaderProps>(function Header(
  { className, ...props },
  ref,
) {
  return <thead ref={ref} className={[styles.header, className].filter(Boolean).join(" ")} {...props} />;
});

export const Body = forwardRef<HTMLTableSectionElement, BodyProps>(function Body(
  { className, ...props },
  ref,
) {
  return <tbody ref={ref} className={[styles.body, className].filter(Boolean).join(" ")} {...props} />;
});

export const Row = forwardRef<HTMLTableRowElement, RowProps>(function Row(
  { className, ...props },
  ref,
) {
  return <tr ref={ref} className={[styles.row, className].filter(Boolean).join(" ")} {...props} />;
});

export const Head = forwardRef<HTMLTableCellElement, HeadProps>(function Head(
  { className, ...props },
  ref,
) {
  return <th ref={ref} className={[styles.head, className].filter(Boolean).join(" ")} {...props} />;
});

export const Cell = forwardRef<HTMLTableCellElement, CellProps>(function Cell(
  { className, ...props },
  ref,
) {
  return <td ref={ref} className={[styles.cell, className].filter(Boolean).join(" ")} {...props} />;
});

export const Caption = forwardRef<HTMLTableCaptionElement, CaptionProps>(function Caption(
  { className, ...props },
  ref,
) {
  return <caption ref={ref} className={[styles.caption, className].filter(Boolean).join(" ")} {...props} />;
});

