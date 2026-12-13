import { cloneElement, isValidElement, useEffect, useId, useState, type ComponentPropsWithRef, type ReactElement, type ReactNode } from "react";

import styles from "./Tooltip.module.css";

export interface TooltipProps extends Omit<ComponentPropsWithRef<"span">, "children" | "content"> {
  children: ReactNode;
  content: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  delay?: number;
}

/** A small hover/focus tooltip that also supports Escape dismissal. */
export function Tooltip({
  children,
  className,
  content,
  defaultOpen = false,
  delay = 150,
  onOpenChange,
  open,
  ...props
}: TooltipProps) {
  const id = useId();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const [pending, setPending] = useState<number>();
  const isOpen = open ?? uncontrolledOpen;

  function setVisibility(next: boolean) {
    if (open === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  }

  function show() {
    if (pending !== undefined) window.clearTimeout(pending);
    setPending(window.setTimeout(() => setVisibility(true), delay));
  }

  function hide() {
    if (pending !== undefined) window.clearTimeout(pending);
    setPending(undefined);
    setVisibility(false);
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && isOpen) hide();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const child = isValidElement(children)
    ? cloneElement(children as ReactElement<{ "aria-describedby"?: string }>, { "aria-describedby": isOpen ? id : undefined })
    : children;

  return (
    <span {...props} className={[styles.root, className].filter(Boolean).join(" ")} onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}>
      {child}
      {isOpen ? <span className={styles.content} id={id} role="tooltip">{content}</span> : null}
    </span>
  );
}
