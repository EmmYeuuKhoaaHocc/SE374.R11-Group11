import { forwardRef, useEffect, useId, useRef, useState, type ChangeEvent, type ComponentPropsWithRef, type KeyboardEvent, type ReactNode } from "react";

import { useUiLocalization } from "../../localization";
import type { ComboboxOption } from "../Combobox";
import styles from "./MultiSelect.module.css";

export interface MultiSelectProps extends Omit<ComponentPropsWithRef<"input">, "value" | "defaultValue" | "type"> {
  label: ReactNode; options: readonly ComboboxOption[]; values?: readonly string[]; defaultValues?: readonly string[]; onValuesChange?: (values: string[]) => void; noOptionsMessage?: ReactNode; hint?: ReactNode; error?: ReactNode; wrapperClassName?: string;
}

/** A filterable multi-selection listbox with removable selected-value chips. */
export const MultiSelect = forwardRef<HTMLInputElement, MultiSelectProps>(function MultiSelect({
  className, defaultValues = [], error, hint, id: providedId, label, noOptionsMessage, onChange, onValuesChange, options, values, wrapperClassName, ...props
}, ref) {
  const localization = useUiLocalization(); const generatedId = useId(); const id = providedId ?? generatedId; const listboxId = `${id}-listbox`; const rootRef = useRef<HTMLDivElement>(null);
  const [uncontrolledValues, setUncontrolledValues] = useState([...defaultValues]); const [query, setQuery] = useState(""); const [open, setOpen] = useState(false); const [activeIndex, setActiveIndex] = useState(0);
  const selected = values ?? uncontrolledValues; const filtered = options.filter((option) => String(option.label).toLocaleLowerCase().includes(query.toLocaleLowerCase())); const hintId = hint ? `${id}-hint` : undefined; const errorId = error ? `${id}-error` : undefined; const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  useEffect(() => { if (!open) return undefined; function closeOnOutsidePointer(event: PointerEvent) { if (!rootRef.current?.contains(event.target as Node)) setOpen(false); } document.addEventListener("pointerdown", closeOnOutsidePointer); return () => document.removeEventListener("pointerdown", closeOnOutsidePointer); }, [open]);
  function update(next: string[]) { if (values === undefined) setUncontrolledValues(next); onValuesChange?.(next); }
  function toggle(option: ComboboxOption) { if (option.disabled) return; update(selected.includes(option.value) ? selected.filter((value) => value !== option.value) : [...selected, option.value]); }
  function remove(value: string) { update(selected.filter((item) => item !== value)); }
  function onInputChange(event: ChangeEvent<HTMLInputElement>) { onChange?.(event); setQuery(event.target.value); setActiveIndex(0); setOpen(true); }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) { if (event.key === "ArrowDown") { event.preventDefault(); setOpen(true); setActiveIndex((index) => Math.min(index + 1, Math.max(filtered.length - 1, 0))); } if (event.key === "ArrowUp") { event.preventDefault(); setActiveIndex((index) => Math.max(index - 1, 0)); } if (event.key === "Enter" && open && filtered[activeIndex]) { event.preventDefault(); toggle(filtered[activeIndex]); } if (event.key === "Escape") setOpen(false); }

  return <div ref={rootRef} className={[styles.root, wrapperClassName].filter(Boolean).join(" ")}><label className={styles.label} htmlFor={id}>{label}</label><div className={styles.control}><div className={styles.chips}><span className={styles.srOnly} id={`${id}-selected`}>{localization.messages.multiSelect.selectedCount(selected.length)}</span>{selected.map((value) => { const option = options.find((item) => item.value === value); return option ? <span className={styles.chip} key={value}>{option.label}<button type="button" aria-label={localization.messages.multiSelect.remove(String(option.label))} onClick={() => remove(value)}>×</button></span> : null; })}<input {...props} ref={ref} id={id} className={[styles.input, className].filter(Boolean).join(" ")} type="text" value={query} role="combobox" aria-expanded={open} aria-controls={listboxId} aria-autocomplete="list" aria-haspopup="listbox" aria-invalid={error ? true : undefined} aria-describedby={describedBy} onFocus={() => setOpen(true)} onChange={onInputChange} onKeyDown={onKeyDown} /></div>{open ? <ul className={styles.listbox} id={listboxId} role="listbox" aria-multiselectable="true">{filtered.length === 0 ? <li className={styles.empty} role="option">{noOptionsMessage ?? localization.messages.multiSelect.noOptions}</li> : filtered.map((option, index) => <li key={option.value} role="option" aria-selected={selected.includes(option.value)} aria-disabled={option.disabled || undefined} className={index === activeIndex ? styles.active : undefined} onMouseDown={(event) => event.preventDefault()} onClick={() => toggle(option)}>{option.label}</li>)}</ul> : null}</div>{hint ? <p className={styles.hint} id={hintId}>{hint}</p> : null}{error ? <p className={styles.error} id={errorId} role="alert">{error}</p> : null}<span className={styles.selectedCount} aria-live="polite">{localization.messages.multiSelect.selectedCount(selected.length)}</span></div>;
});
