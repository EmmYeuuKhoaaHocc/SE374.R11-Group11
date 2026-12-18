import {
  forwardRef,
  useId,
  type ComponentPropsWithRef,
  type ReactNode,
} from "react";

import { useUiLocalization } from "../../localization";
import styles from "./SearchInput.module.css";

export interface SearchInputProps extends Omit<
  ComponentPropsWithRef<"input">,
  "type"
> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  wrapperClassName?: string;
  clearLabel?: string;
  onClear?: () => void;
}

/** A labelled native search input with an accessible clear action. */
export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(
  function SearchInput(
    {
      "aria-describedby": ariaDescribedBy,
      "aria-invalid": ariaInvalid,
      className,
      clearLabel,
      defaultValue,
      error,
      hint,
      id: providedId,
      label,
      onClear,
      onChange,
      required,
      value,
      wrapperClassName,
      ...props
    },
    ref,
  ) {
    const localization = useUiLocalization();
    const generatedId = useId();
    const id = providedId ?? generatedId;
    const hintId = hint ? `${id}-hint` : undefined;
    const errorId = error ? `${id}-error` : undefined;
    const describedBy =
      [ariaDescribedBy, hintId, errorId].filter(Boolean).join(" ") || undefined;
    const resolvedClearLabel =
      clearLabel ?? localization.messages.searchInput.clear;
    const hasValue =
      value !== undefined
        ? String(value).length > 0
        : String(defaultValue ?? "").length > 0;

    function clear() {
      const input = typeof ref === "object" && ref ? ref.current : null;
      if (input) {
        input.value = "";
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
      onClear?.();
    }

    return (
      <div
        className={[styles.root, wrapperClassName].filter(Boolean).join(" ")}
      >
        <label className={styles.label} htmlFor={id}>
          {label}
          {required ? <span aria-hidden="true"> *</span> : null}
        </label>
        <div className={styles.control}>
          <input
            {...props}
            ref={ref}
            id={id}
            className={[styles.input, className].filter(Boolean).join(" ")}
            type="search"
            defaultValue={defaultValue}
            value={value}
            required={required}
            aria-invalid={error ? true : ariaInvalid}
            aria-describedby={describedBy}
            onChange={onChange}
          />
          {hasValue || onClear ? (
            <button
              type="button"
              className={styles.clear}
              aria-label={resolvedClearLabel}
              onClick={clear}
            >
              ×
            </button>
          ) : null}
        </div>
        {hint ? (
          <p className={styles.hint} id={hintId}>
            {hint}
          </p>
        ) : null}
        {error ? (
          <p className={styles.error} id={errorId} role="alert">
            {error}
          </p>
        ) : null}
      </div>
    );
  },
);
