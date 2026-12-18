import { cloneElement, isValidElement, useCallback, useEffect, useId, useRef, useState, type KeyboardEventHandler, type MouseEventHandler, type ReactElement, type ReactNode } from "react";

type DropdownTriggerProps = { onClick?: MouseEventHandler; onKeyDown?: KeyboardEventHandler };

import { useUiLocalization } from "../../localization";
import styles from "./DropdownMenu.module.css";

export interface DropdownMenuItem {
  id: string;
  label: ReactNode;
  onSelect?: () => void;
  disabled?: boolean;
}

export interface DropdownMenuProps {
  trigger: ReactElement<DropdownTriggerProps>;
  items: readonly DropdownMenuItem[];
  /** Where the menu is anchored relative to its trigger. */
  placement?: "bottom" | "top";
  /** Optional class for feature-specific menu sizing and presentation. */
  menuClassName?: string;
  /** Optional class for the trigger/menu wrapper. */
  rootClassName?: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  label?: string;
}

/** A small, keyboard-navigable menu for action lists. */
export function DropdownMenu({ defaultOpen = false, items, label, menuClassName, onOpenChange, open, placement = "bottom", rootClassName, trigger }: DropdownMenuProps) {
  const localization = useUiLocalization();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const isOpen = open ?? uncontrolledOpen;
  const enabled = items.map((item, index) => ({ item, index })).filter(({ item }) => !item.disabled);

  const setVisibility = useCallback((next: boolean) => {
    if (open === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  }, [onOpenChange, open]);

  useEffect(() => {
    function onOutside(event: PointerEvent) {
      if (isOpen && rootRef.current && !rootRef.current.contains(event.target as Node)) setVisibility(false);
    }
    function onEscape(event: KeyboardEvent) { if (event.key === "Escape" && isOpen) setVisibility(false); }
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("keydown", onEscape);
    return () => { document.removeEventListener("pointerdown", onOutside); document.removeEventListener("keydown", onEscape); };
  }, [isOpen, setVisibility]);

  useEffect(() => {
    if (!isOpen || enabled.length === 0) return;
    const item = menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')[activeIndex];
    item?.focus();
  }, [activeIndex, enabled, isOpen]);

  const triggerElement = isValidElement(trigger)
    ? cloneElement(trigger, {
      "aria-haspopup": "menu",
      "aria-expanded": isOpen,
      "aria-controls": menuId,
      onClick: (event: React.MouseEvent) => { trigger.props.onClick?.(event); setVisibility(!isOpen); },
      onKeyDown: (event: React.KeyboardEvent) => {
        trigger.props.onKeyDown?.(event);
        if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") { event.preventDefault(); setVisibility(true); }
      },
    } as Partial<unknown>)
    : trigger;

  function onMenuKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape") { event.preventDefault(); setVisibility(false); return; }
    if (enabled.length === 0) return;
    if (event.key === "ArrowDown") { event.preventDefault(); setActiveIndex((index) => (index + 1) % enabled.length); }
    if (event.key === "ArrowUp") { event.preventDefault(); setActiveIndex((index) => (index - 1 + enabled.length) % enabled.length); }
    if (event.key === "Home") { event.preventDefault(); setActiveIndex(0); }
    if (event.key === "End") { event.preventDefault(); setActiveIndex(enabled.length - 1); }
  }

  return <div className={[styles.root, rootClassName].filter(Boolean).join(" ")} ref={rootRef}>
    {triggerElement}
    {isOpen ? <div className={[styles.menu, placement === "top" ? styles.menuTop : "", menuClassName].filter(Boolean).join(" ")} ref={menuRef} id={menuId} role="menu" aria-label={label ?? localization.messages.dropdownMenu.menu} onKeyDown={onMenuKeyDown}>
      {items.map((item, index) => <button key={item.id} type="button" role="menuitem" className={styles.item} disabled={item.disabled} tabIndex={!item.disabled && enabled[activeIndex]?.index === index ? 0 : -1} onFocus={() => setActiveIndex(enabled.findIndex(({ index: itemIndex }) => itemIndex === index))} onClick={() => { item.onSelect?.(); setVisibility(false); }}>{item.label}</button>)}
    </div> : null}
  </div>;
}
