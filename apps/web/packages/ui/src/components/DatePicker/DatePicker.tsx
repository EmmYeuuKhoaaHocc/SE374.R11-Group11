import { forwardRef, useId, useState, type ChangeEvent, type ComponentPropsWithRef, type ReactNode } from "react";

import { useUiLocalization } from "../../localization";
import styles from "./DatePicker.module.css";

export interface DatePickerProps extends Omit<ComponentPropsWithRef<"input">, "type" | "value" | "defaultValue"> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  wrapperClassName?: string;
  value?: string | null;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  clearable?: boolean;
  clearLabel?: string;
}

/** Native date input with an ISO `YYYY-MM-DD` value contract and optional clear action. */
export const DatePicker = forwardRef<HTMLInputElement, DatePickerProps>(function DatePicker({
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  className,
  clearLabel,
  clearable = false,
  defaultValue = "",
  error,
  hint,
  id: providedId,
  label,
  onChange,
  onValueChange,
  required,
  value,
  wrapperClassName,
  ...props
}, ref) {
  const localization = useUiLocalization();
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const resolvedValue = value ?? (value === null ? "" : uncontrolledValue);
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [ariaDescribedBy, hintId, errorId].filter(Boolean).join(" ") || undefined;

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    if (value === undefined) setUncontrolledValue(event.target.value);
    onChange?.(event);
    onValueChange?.(event.target.value);
  }
  function clear() {
    if (value === undefined) setUncontrolledValue("");
    onValueChange?.("");
  }

  return <div className={[styles.root, wrapperClassName].filter(Boolean).join(" ")}>
    <label className={styles.label} htmlFor={id}>{label}{required ? <span aria-hidden="true"> *</span> : null}</label>
    <div className={styles.control}><input {...props} ref={ref} id={id} className={[styles.input, className].filter(Boolean).join(" ")} type="date" value={resolvedValue} required={required} aria-invalid={error ? true : ariaInvalid} aria-describedby={describedBy} onChange={handleChange} />{clearable && resolvedValue ? <button type="button" className={styles.clear} onClick={clear} aria-label={clearLabel ?? localization.messages.datePicker.clear}>×</button> : null}</div>
    {hint ? <p className={styles.hint} id={hintId}>{hint}</p> : null}
    {error ? <p className={styles.error} id={errorId} role="alert">{error}</p> : null}
  </div>;
});
