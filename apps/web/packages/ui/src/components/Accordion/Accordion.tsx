import { forwardRef, useId, useState, type ComponentPropsWithRef, type ReactNode } from "react";

import styles from "./Accordion.module.css";

export interface AccordionItem {
  id: string;
  title: ReactNode;
  content: ReactNode;
  disabled?: boolean;
}

export interface AccordionProps extends Omit<ComponentPropsWithRef<"div">, "children"> {
  items: readonly AccordionItem[];
  multiple?: boolean;
  value?: string | readonly string[];
  defaultValue?: string | readonly string[];
  onValueChange?: (value: string | string[]) => void;
}

/** A keyboard-friendly accordion with native buttons and labelled regions. */
export const Accordion = forwardRef<HTMLDivElement, AccordionProps>(function Accordion({
  className,
  defaultValue,
  items,
  multiple = false,
  onValueChange,
  value,
  ...props
}, ref) {
  const initial = normalizeValue(value ?? defaultValue, multiple);
  const [uncontrolled, setUncontrolled] = useState(initial);
  const open = normalizeValue(value ?? uncontrolled, multiple);
  const baseId = useId();

  function toggle(id: string) {
    const next: string[] = multiple
      ? (open.includes(id) ? open.filter((item) => item !== id) : [...open, id])
      : (open.includes(id) ? [] : [id]);
    if (value === undefined) setUncontrolled(next);
    onValueChange?.(multiple ? next : next[0] ?? "");
  }

  return (
    <div {...props} ref={ref} className={[styles.root, className].filter(Boolean).join(" ")}>
      {items.map((item) => {
        const contentId = `${baseId}-${item.id}-content`;
        const triggerId = `${baseId}-${item.id}-trigger`;
        const isOpen = open.includes(item.id);
        return (
          <div className={styles.item} key={item.id}>
            <h3 className={styles.heading}>
              <button id={triggerId} type="button" className={styles.trigger} disabled={item.disabled} aria-expanded={isOpen} aria-controls={contentId} onClick={() => toggle(item.id)}>
                <span>{item.title}</span><span className={styles.icon} aria-hidden="true">{isOpen ? "−" : "+"}</span>
              </button>
            </h3>
            {isOpen ? <div className={styles.content} id={contentId} role="region" aria-labelledby={triggerId}>{item.content}</div> : null}
          </div>
        );
      })}
    </div>
  );
});

function normalizeValue(value: string | readonly string[] | undefined, multiple: boolean): string[] {
  if (typeof value === "string") return value ? [value] : [];
  if (!value) return [];
  return multiple ? [...value] : value.slice(0, 1);
}
