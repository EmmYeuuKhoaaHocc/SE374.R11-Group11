import { forwardRef, type ComponentPropsWithRef, type ReactNode } from "react";

import styles from "./Badge.module.css";

export type BadgeTone = "neutral" | "info" | "success" | "warning" | "error";

/** Props for a compact semantic status badge. */
export interface BadgeProps extends ComponentPropsWithRef<"span"> {
  tone?: BadgeTone;
  children: ReactNode;
}

/**
 * A compact status label. Use text alongside color so meaning is never color-only.
 *
 * @example
 * <Badge tone="success">Approved</Badge>
 */
export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(function Badge(
  { children, className, tone = "neutral", ...props },
  ref,
) {
  const classes = [styles.root, styles[tone], className].filter(Boolean).join(" ");

  return (
    <span {...props} ref={ref} className={classes}>
      {children}
    </span>
  );
});
