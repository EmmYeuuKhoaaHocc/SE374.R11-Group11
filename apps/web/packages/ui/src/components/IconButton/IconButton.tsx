import { forwardRef, type ComponentPropsWithRef, type ReactNode } from "react";

import styles from "./IconButton.module.css";

export type IconButtonSize = "sm" | "md" | "lg";

/** An icon-only button. An accessible `aria-label` is required by the public API. */
export interface IconButtonProps
  extends Omit<ComponentPropsWithRef<"button">, "children" | "aria-label" | "aria-labelledby"> {
  "aria-label": string;
  children: ReactNode;
  size?: IconButtonSize;
  isLoading?: boolean;
}

/**
 * An accessible icon-only action.
 *
 * @example
 * <IconButton aria-label="Close" onClick={close}><CloseIcon /></IconButton>
 */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { children, className, disabled, isLoading = false, size = "md", type, ...props },
  ref,
) {
  const classes = [styles.root, styles[`size${capitalize(size)}`], className].filter(Boolean).join(" ");

  return (
    <button
      {...props}
      ref={ref}
      className={classes}
      type={type ?? "button"}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
    >
      {isLoading ? <span className={styles.loadingIndicator} aria-hidden="true" /> : children}
    </button>
  );
});

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
