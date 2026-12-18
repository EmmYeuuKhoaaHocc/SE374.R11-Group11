import { forwardRef, useId, type ComponentPropsWithRef, type ReactNode } from "react";

import styles from "./EmptyState.module.css";

/** Props for an informative empty-state surface. */
export interface EmptyStateProps extends Omit<ComponentPropsWithRef<"section">, "children" | "title"> {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
}

/**
 * A presentational empty state with an optional icon and action slot.
 *
 * @example
 * <EmptyState title="No results" description="Try changing your filters." action={<Button>Reset filters</Button>} />
 */
export const EmptyState = forwardRef<HTMLElement, EmptyStateProps>(function EmptyState(
  { action, className, description, icon, title, ...props },
  ref,
) {
  const titleId = useId();
  const classes = [styles.root, className].filter(Boolean).join(" ");

  return (
    <section {...props} ref={ref} className={classes} aria-labelledby={titleId}>
      {icon ? <div className={styles.icon} aria-hidden="true">{icon}</div> : null}
      <h2 className={styles.title} id={titleId}>{title}</h2>
      {description ? <p className={styles.description}>{description}</p> : null}
      {action ? <div className={styles.action}>{action}</div> : null}
    </section>
  );
});
