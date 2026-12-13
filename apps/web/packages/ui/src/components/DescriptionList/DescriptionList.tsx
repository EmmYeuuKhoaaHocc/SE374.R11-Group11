import { forwardRef, type ComponentPropsWithRef, type ReactNode } from "react";

import styles from "./DescriptionList.module.css";

export interface DescriptionListItem {
  id?: string;
  label: ReactNode;
  value: ReactNode;
}

export interface DescriptionListProps extends Omit<ComponentPropsWithRef<"dl">, "children"> {
  items: readonly DescriptionListItem[];
}

/** A responsive semantic description list for labels and values. */
export const DescriptionList = forwardRef<HTMLDListElement, DescriptionListProps>(function DescriptionList({
  className,
  items,
  ...props
}, ref) {
  return (
    <dl {...props} ref={ref} className={[styles.root, className].filter(Boolean).join(" ")}>
      {items.map((item, index) => (
        <div className={styles.item} key={item.id ?? `description-${index}`}>
          <dt className={styles.label}>{item.label}</dt>
          <dd className={styles.value}>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
});

/** Backwards-friendly name for screens that present a key/value summary. */
export const KeyValueList = DescriptionList;
