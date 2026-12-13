import { forwardRef, type ComponentPropsWithRef } from "react";

import styles from "./Divider.module.css";

export interface DividerProps extends Omit<ComponentPropsWithRef<"div">, "children"> {
  orientation?: "horizontal" | "vertical";
  /** Decorative dividers are hidden from the accessibility tree. */
  decorative?: boolean;
}

/** A semantic separator or a purely visual divider. */
export const Divider = forwardRef<HTMLElement, DividerProps>(function Divider({
  "aria-hidden": ariaHidden,
  className,
  decorative = false,
  orientation = "horizontal",
  role,
  ...props
}, ref) {
  const classes = [styles.root, styles[orientation], className].filter(Boolean).join(" ");
  const setRef = (node: HTMLElement | null) => {
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  };

  if (orientation === "horizontal") {
    return (
      <hr
        {...props}
        ref={setRef}
        className={classes}
        aria-hidden={decorative ? true : ariaHidden}
        role={decorative ? undefined : role}
      />
    );
  }

  return (
    <div
      {...props}
      ref={setRef}
      className={classes}
      aria-hidden={decorative ? true : ariaHidden}
      aria-orientation={decorative ? undefined : "vertical"}
      role={decorative ? undefined : role ?? "separator"}
    />
  );
});
