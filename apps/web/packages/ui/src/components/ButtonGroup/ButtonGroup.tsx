import { forwardRef, type ComponentPropsWithRef, type ReactNode } from "react";

import styles from "./ButtonGroup.module.css";

export type ButtonGroupOrientation = "horizontal" | "vertical";
export type ButtonGroupAlign = "start" | "center" | "end" | "stretch";

export interface ButtonGroupProps extends Omit<ComponentPropsWithRef<"div">, "children"> {
  children: ReactNode;
  orientation?: ButtonGroupOrientation;
  align?: ButtonGroupAlign;
}

/** Groups related buttons without changing the native behavior of its children. */
export const ButtonGroup = forwardRef<HTMLDivElement, ButtonGroupProps>(function ButtonGroup({
  align = "start",
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
  children,
  className,
  orientation = "horizontal",
  role,
  ...props
}, ref) {
  const resolvedRole = role ?? (ariaLabel || ariaLabelledby ? "group" : undefined);
  const classes = [styles.root, styles[orientation], className].filter(Boolean).join(" ");

  return (
    <div
      {...props}
      ref={ref}
      className={classes}
      data-align={align}
      role={resolvedRole}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledby}
    >
      {children}
    </div>
  );
});
