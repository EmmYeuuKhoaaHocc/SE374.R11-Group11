import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentPropsWithRef,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { useUiLocalization } from "../../localization";
import type { ComboboxOption } from "../Combobox";
import styles from "./MultiSelect.module.css";

export interface MultiSelectProps extends Omit<ComponentPropsWithRef<"input">, "value" | "defaultValue" | "type"> {
  label: ReactNode;
  options: readonly ComboboxOption[];
  values?: readonly string[];
  defaultValues?: readonly string[];
  onValuesChange?: (values: string[]) => void;
  noOptionsMessage?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  wrapperClassName?: string;
  clearable?: boolean;
  clearLabel?: string;
  isLoading?: boolean;
  loadingLabel?: ReactNode;
  hasMore?: boolean;
  onLoadMore?: () => void;
  loadMoreLabel?: ReactNode;
  maxSelections?: number;
  maxVisibleChips?: number;
  showSelectAll?: boolean;
  selectAllLabel?: string;
  clearAllLabel?: string;
}

function ClearIcon() {
  return <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="m6 6 8 8M14 6l-8 8" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" /></svg>;
}

function CheckIcon() {
  return <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="m4.5 10.5 3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></svg>;
}

/** A filterable multi-selection listbox with removable selected-value chips. */
export const MultiSelect = forwardRef<HTMLInputElement, MultiSelectProps>(function MultiSelect({
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  className,
  clearAllLabel,
  clearLabel,
  clearable = true,
  defaultValues = [],
  error,
  hasMore = false,
  hint,
  id: providedId,
  isLoading = false,
  label,
  loadMoreLabel,
  loadingLabel,
  maxSelections,
  maxVisibleChips = 4,
  noOptionsMessage,
  onChange,
  onLoadMore,
  onValuesChange,
  options,
  selectAllLabel,
  showSelectAll = false,
  values,
  wrapperClassName,
  ...props
}, ref) {
  const localization = useUiLocalization();
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const listboxId = `${id}-listbox`;
  const selectedId = `${id}-selected`;
  const rootRef = useRef<HTMLDivElement>(null);
  const [uncontrolledValues, setUncontrolledValues] = useState([...defaultValues]);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);

  const selected = values ?? uncontrolledValues;
  const filtered = options.filter((option) => String(option.label).toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  const selectedOptions = selected.map((value) => options.find((option) => option.value === value)).filter((option): option is ComboboxOption => Boolean(option));
  const visibleOptions = expanded ? selectedOptions : selectedOptions.slice(0, maxVisibleChips);
  const hiddenCount = Math.max(selectedOptions.length - visibleOptions.length, 0);
  const showSelectedCount = selected.length > 0 || maxSelections !== undefined;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [ariaDescribedBy, selectedId, hintId, errorId].filter(Boolean).join(" ") || undefined;

  useEffect(() => {
    if (!open) return undefined;
    function closeOnOutsidePointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [open]);

  function update(next: string[]) {
    if (values === undefined) setUncontrolledValues(next);
    onValuesChange?.(next);
  }

  function toggle(option: ComboboxOption) {
    if (option.disabled) return;
    if (selected.includes(option.value)) {
      update(selected.filter((value) => value !== option.value));
      return;
    }
    if (maxSelections !== undefined && selected.length >= maxSelections) return;
    update([...selected, option.value]);
  }

  function remove(value: string) {
    update(selected.filter((item) => item !== value));
  }

  function clearAll() {
    update([]);
    setQuery("");
  }

  function selectAll() {
    const available = options.filter((option) => !option.disabled).map((option) => option.value);
    const next = maxSelections === undefined ? available : available.slice(0, maxSelections);
    update(next);
  }

  function onInputChange(event: ChangeEvent<HTMLInputElement>) {
    onChange?.(event);
    setQuery(event.target.value);
    setActiveIndex(0);
    setOpen(true);
  }

  function nextEnabledIndex(start: number, direction: 1 | -1): number {
    if (filtered.length === 0) return 0;
    let index = start;
    for (let step = 0; step < filtered.length; step += 1) {
      index = (index + direction + filtered.length) % filtered.length;
      if (!filtered[index]?.disabled) return index;
    }
    return start;
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => nextEnabledIndex(index, 1));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => nextEnabledIndex(index, -1));
      return;
    }
    if (event.key === "Home" && open) {
      event.preventDefault();
      const firstEnabled = filtered.findIndex((option) => !option.disabled);
      setActiveIndex(firstEnabled >= 0 ? firstEnabled : 0);
      return;
    }
    if (event.key === "End" && open) {
      event.preventDefault();
      const lastEnabled = [...filtered].reverse().findIndex((option) => !option.disabled);
      setActiveIndex(lastEnabled >= 0 ? filtered.length - 1 - lastEnabled : 0);
      return;
    }
    if (event.key === "Enter" && open && filtered[activeIndex]) {
      event.preventDefault();
      toggle(filtered[activeIndex]);
      return;
    }
    if (event.key === "Backspace" && !query && selected.length > 0) {
      remove(selected[selected.length - 1]);
      return;
    }
    if (event.key === "Escape") setOpen(false);
  }

  return (
    <div ref={rootRef} className={[styles.root, wrapperClassName].filter(Boolean).join(" ")}>
      <label className={styles.label} htmlFor={id}>{label}</label>
      <div className={styles.control}>
        <div className={styles.chips}>
          {visibleOptions.map((option) => (
            <span className={styles.chip} key={option.value}>
              <span className={styles.chipLabel}>{option.label}</span>
              <button type="button" aria-label={localization.messages.multiSelect.remove(String(option.label))} onMouseDown={(event) => event.preventDefault()} onClick={() => remove(option.value)}><ClearIcon /></button>
            </span>
          ))}
          {hiddenCount > 0 ? <button type="button" className={styles.moreChip} onMouseDown={(event) => event.preventDefault()} onClick={() => setExpanded((current) => !current)}>{expanded ? "Less" : `+${hiddenCount}`}</button> : null}
          <span className={styles.srOnly} id={selectedId}>{localization.messages.multiSelect.selectedCount(selected.length)}</span>
          <input
            {...props}
            ref={ref}
            id={id}
            className={[styles.input, className].filter(Boolean).join(" ")}
            type="text"
            value={query}
            role="combobox"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-haspopup="listbox"
            aria-activedescendant={open && filtered[activeIndex] ? `${listboxId}-${filtered[activeIndex].value}` : undefined}
            aria-invalid={error ? true : ariaInvalid}
            aria-describedby={describedBy}
            aria-busy={isLoading || undefined}
            onFocus={() => setOpen(true)}
            onClick={() => setOpen(true)}
            onChange={onInputChange}
            onKeyDown={onKeyDown}
          />
          {clearable && selected.length > 0 ? <button type="button" className={styles.clearAll} aria-label={clearLabel ?? clearAllLabel ?? localization.messages.multiSelect.clear} onMouseDown={(event) => event.preventDefault()} onClick={clearAll}><ClearIcon /></button> : null}
        </div>
        {open ? (
          <ul className={styles.listbox} id={listboxId} role="listbox" aria-multiselectable="true">
            {showSelectAll && !isLoading && options.length > 0 ? <li className={styles.bulkActions}><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={selectAll}>{selectAllLabel ?? localization.messages.multiSelect.selectAll}</button><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={clearAll}>{localization.messages.multiSelect.clearAll}</button></li> : null}
            {isLoading ? <li className={styles.status} role="status" aria-live="polite">{loadingLabel ?? localization.messages.multiSelect.loading}</li> : filtered.length === 0 ? <li className={styles.empty} role="option" aria-disabled="true">{noOptionsMessage ?? localization.messages.multiSelect.noOptions}</li> : filtered.map((option, index) => <li key={option.value} id={`${listboxId}-${option.value}`} role="option" aria-selected={selected.includes(option.value)} aria-disabled={option.disabled || undefined} className={[styles.option, index === activeIndex ? styles.active : "", option.disabled ? styles.disabled : ""].filter(Boolean).join(" ")} onMouseDown={(event) => event.preventDefault()} onClick={() => toggle(option)}><span className={styles.optionContent}><span className={styles.optionLabel}>{option.label}</span>{option.description ? <span className={styles.optionDescription}>{option.description}</span> : null}</span>{selected.includes(option.value) ? <span className={styles.check}><CheckIcon /></span> : null}</li>)}
            {hasMore && !isLoading && onLoadMore ? <li className={styles.footer}><button type="button" className={styles.loadMore} onMouseDown={(event) => event.preventDefault()} onClick={onLoadMore}>{loadMoreLabel ?? localization.messages.multiSelect.loadMore}</button></li> : null}
          </ul>
        ) : null}
      </div>
      {hint ? <p className={styles.hint} id={hintId}>{hint}</p> : null}
      {error ? <p className={styles.error} id={errorId} role="alert">{error}</p> : null}
      {showSelectedCount ? <span className={styles.selectedCount} aria-live="polite">{localization.messages.multiSelect.selectedCount(selected.length)}</span> : null}
    </div>
  );
});
