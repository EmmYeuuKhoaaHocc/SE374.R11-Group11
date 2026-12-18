import {
  forwardRef,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentPropsWithRef,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { useUiLocalization } from "../../localization";
import styles from "./Combobox.module.css";

export interface ComboboxOption {
  value: string;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
}

export interface ComboboxProps extends Omit<ComponentPropsWithRef<"input">, "value" | "defaultValue" | "type"> {
  label: ReactNode;
  options: readonly ComboboxOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  inputValue?: string;
  defaultInputValue?: string;
  onInputValueChange?: (value: string) => void;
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
}

function ChevronIcon() {
  return <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="m5.5 7.5 4.5 4.5 4.5-4.5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" /></svg>;
}

function ClearIcon() {
  return <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="m6 6 8 8M14 6l-8 8" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" /></svg>;
}

function CheckIcon() {
  return <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="m4.5 10.5 3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></svg>;
}

function getOptionText(option: ComboboxOption): string {
  return String(option.label);
}

/** An accessible filterable single-selection listbox combobox. */
export const Combobox = forwardRef<HTMLInputElement, ComboboxProps>(function Combobox({
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  className,
  clearLabel,
  clearable = false,
  defaultInputValue = "",
  defaultValue = "",
  error,
  hasMore = false,
  hint,
  id: providedId,
  inputValue,
  isLoading = false,
  label,
  loadMoreLabel,
  loadingLabel,
  noOptionsMessage,
  onChange,
  onInputValueChange,
  onLoadMore,
  onValueChange,
  options,
  value,
  wrapperClassName,
  ...props
}, ref) {
  const localization = useUiLocalization();
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const listboxId = `${id}-listbox`;
  const rootRef = useRef<HTMLDivElement>(null);
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const initialSelectedOption = options.find((option) => option.value === (value ?? defaultValue));
  const [uncontrolledInput, setUncontrolledInput] = useState(defaultInputValue || (initialSelectedOption ? getOptionText(initialSelectedOption) : ""));
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const selectedValue = value ?? uncontrolledValue;
  const query = inputValue ?? uncontrolledInput;
  const filtered = useMemo(() => {
    const normalizedQuery = query.toLocaleLowerCase();
    return options.filter((option) => getOptionText(option).toLocaleLowerCase().includes(normalizedQuery));
  }, [options, query]);
  const safeActiveIndex = Math.min(activeIndex, Math.max(filtered.length - 1, 0));
  const active = filtered[safeActiveIndex];
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [ariaDescribedBy, hintId, errorId].filter(Boolean).join(" ") || undefined;

  useEffect(() => {
    if (!open) return undefined;
    function closeOnOutsidePointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [open]);

  function updateInput(next: string) {
    if (inputValue === undefined) setUncontrolledInput(next);
    onInputValueChange?.(next);
  }

  function select(option: ComboboxOption) {
    if (option.disabled) return;
    if (value === undefined) setUncontrolledValue(option.value);
    updateInput(getOptionText(option));
    onValueChange?.(option.value);
    setOpen(false);
  }

  function clearSelection() {
    if (value === undefined) setUncontrolledValue("");
    updateInput("");
    onValueChange?.("");
    setActiveIndex(0);
  }

  function onInputChange(event: ChangeEvent<HTMLInputElement>) {
    onChange?.(event);
    updateInput(event.target.value);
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

  function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => nextEnabledIndex(index, 1));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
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
    if (event.key === "Enter" && open && active) {
      event.preventDefault();
      select(active);
      return;
    }
    if (event.key === "Escape") setOpen(false);
  }

  return (
    <div ref={rootRef} className={[styles.root, wrapperClassName].filter(Boolean).join(" ")}>
      <label className={styles.label} htmlFor={id}>{label}</label>
      <div className={styles.control}>
        <input
          {...props}
          ref={ref}
          id={id}
          className={[styles.input, className].filter(Boolean).join(" ")}
          type="text"
          role="combobox"
          value={query}
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-haspopup="listbox"
          aria-activedescendant={open && active ? `${listboxId}-${active.value}` : undefined}
          aria-describedby={describedBy}
          aria-invalid={error ? true : ariaInvalid}
          aria-busy={isLoading || undefined}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={onInputChange}
          onKeyDown={onInputKeyDown}
        />
        <span className={styles.chevron} aria-hidden="true"><ChevronIcon /></span>
        {clearable && (query || selectedValue) ? (
          <button type="button" className={styles.clear} aria-label={clearLabel ?? localization.messages.combobox.clear} onMouseDown={(event) => event.preventDefault()} onClick={clearSelection}>
            <ClearIcon />
          </button>
        ) : null}
        {open ? (
          <ul className={styles.listbox} id={listboxId} role="listbox">
            {isLoading ? (
              <li className={styles.status} role="status" aria-live="polite">{loadingLabel ?? localization.messages.combobox.loading}</li>
            ) : filtered.length === 0 ? (
              <li className={styles.empty} role="option" aria-disabled="true">{noOptionsMessage ?? localization.messages.combobox.noOptions}</li>
            ) : (
              filtered.map((option, index) => (
                <li key={option.value} id={`${listboxId}-${option.value}`} role="option" aria-selected={option.value === selectedValue} aria-disabled={option.disabled || undefined} className={[styles.option, index === activeIndex ? styles.active : "", option.disabled ? styles.disabled : ""].filter(Boolean).join(" ")} onMouseDown={(event) => event.preventDefault()} onClick={() => select(option)}>
                  <span className={styles.optionContent}>
                    <span className={styles.optionLabel}>{option.label}</span>
                    {option.description ? <span className={styles.optionDescription}>{option.description}</span> : null}
                  </span>
                  {option.value === selectedValue ? <span className={styles.check}><CheckIcon /></span> : null}
                </li>
              ))
            )}
            {hasMore && !isLoading && onLoadMore ? <li className={styles.footer}><button type="button" className={styles.loadMore} onMouseDown={(event) => event.preventDefault()} onClick={onLoadMore}>{loadMoreLabel ?? localization.messages.combobox.loadMore}</button></li> : null}
          </ul>
        ) : null}
      </div>
      {hint ? <p className={styles.hint} id={hintId}>{hint}</p> : null}
      {error ? <p className={styles.error} id={errorId} role="alert">{error}</p> : null}
    </div>
  );
});
