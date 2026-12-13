import { cloneElement, isValidElement, useCallback, useEffect, useId, useRef, useState, type MouseEventHandler, type ReactElement, type ReactNode } from "react";

import styles from "./Popover.module.css";

export interface PopoverProps {
  trigger: ReactElement<{ onClick?: MouseEventHandler }>;
  children: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  closeOnSelect?: boolean;
}

/** A lightweight anchored popover with Escape and outside-click dismissal. */
export function Popover({ children, closeOnSelect = false, defaultOpen = false, onOpenChange, open, trigger }: PopoverProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const rootRef = useRef<HTMLDivElement>(null);
  const contentId = useId();
  const isOpen = open ?? uncontrolledOpen;

  const setVisibility = useCallback((next: boolean) => {
    if (open === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  }, [onOpenChange, open]);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (isOpen && rootRef.current && !rootRef.current.contains(event.target as Node)) setVisibility(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && isOpen) setVisibility(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => { document.removeEventListener("pointerdown", onPointerDown); document.removeEventListener("keydown", onKeyDown); };
  }, [isOpen, setVisibility]);

  const triggerElement = isValidElement(trigger)
    ? cloneElement(trigger, {
      "aria-haspopup": "dialog",
      "aria-expanded": isOpen,
      "aria-controls": contentId,
      onClick: (event: React.MouseEvent) => { trigger.props.onClick?.(event); setVisibility(!isOpen); },
    } as Partial<unknown>)
    : trigger;

  return <div className={styles.root} ref={rootRef}>{triggerElement}{isOpen ? <div className={styles.content} id={contentId} role="dialog" tabIndex={-1} onClick={closeOnSelect ? () => setVisibility(false) : undefined}>{children}</div> : null}</div>;
}
