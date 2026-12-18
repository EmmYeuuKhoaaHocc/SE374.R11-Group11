import { forwardRef, useId, useState, type ComponentPropsWithRef, type ReactNode } from "react";

import { useUiLocalization } from "../../localization";
import styles from "./DateRangePicker.module.css";

export interface DateRangeValue { start: string; end: string; }
export interface DateRangePickerProps extends Omit<ComponentPropsWithRef<"fieldset">, "children" | "defaultValue"> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  value?: DateRangeValue | null;
  defaultValue?: DateRangeValue;
  onValueChange?: (value: DateRangeValue) => void;
  startLabel?: ReactNode;
  endLabel?: ReactNode;
  clearable?: boolean;
  clearLabel?: string;
}

/** Two native date inputs with a clear ISO start/end value contract. */
export const DateRangePicker = forwardRef<HTMLFieldSetElement, DateRangePickerProps>(function DateRangePicker({
  clearLabel,
  clearable = false,
  defaultValue = { start: "", end: "" },
  endLabel,
  error,
  hint,
  label,
  onValueChange,
  startLabel,
  value,
  ...props
}, ref) {
  const localization = useUiLocalization();
  const baseId = useId();
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const resolved = value ?? (value === null ? { start: "", end: "" } : uncontrolledValue);

  function change(key: keyof DateRangeValue, next: string) {
    const nextValue = { ...resolved, [key]: next };
    if (value === undefined) setUncontrolledValue(nextValue);
    onValueChange?.(nextValue);
  }
  function clear() {
    const nextValue = { start: "", end: "" };
    if (value === undefined) setUncontrolledValue(nextValue);
    onValueChange?.(nextValue);
  }

  return <fieldset {...props} ref={ref} className={[styles.root, props.className].filter(Boolean).join(" ")}>
    <legend className={styles.legend}>{label}</legend>
    <div className={styles.fields}>
      <label htmlFor={`${baseId}-start`}>{startLabel ?? localization.messages.dateRangePicker.startLabel}<input id={`${baseId}-start`} type="date" value={resolved.start} onChange={(event) => change("start", event.target.value)} /></label>
      <label htmlFor={`${baseId}-end`}>{endLabel ?? localization.messages.dateRangePicker.endLabel}<input id={`${baseId}-end`} type="date" value={resolved.end} min={resolved.start || undefined} onChange={(event) => change("end", event.target.value)} /></label>
      {clearable && (resolved.start || resolved.end) ? <button type="button" className={styles.clear} onClick={clear} aria-label={clearLabel ?? localization.messages.dateRangePicker.clear}>×</button> : null}
    </div>
    {hint ? <p className={styles.hint}>{hint}</p> : null}
    {error ? <p className={styles.error} role="alert">{error}</p> : null}
  </fieldset>;
});
