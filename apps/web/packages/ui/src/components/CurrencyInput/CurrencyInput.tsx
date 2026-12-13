import { forwardRef, useId, useState, type ComponentPropsWithRef, type FocusEvent, type ReactNode } from "react";

import { useUiLocalization } from "../../localization";
import styles from "./CurrencyInput.module.css";

export interface CurrencyInputProps extends Omit<ComponentPropsWithRef<"input">, "type" | "value" | "defaultValue"> {
  label: ReactNode;
  currency: string;
  locale?: string;
  value?: number | null;
  defaultValue?: number | null;
  onValueChange?: (value: number | null) => void;
  hint?: ReactNode;
  error?: ReactNode;
  wrapperClassName?: string;
}

/** Locale-aware currency display/input. It formats values only and does not perform financial calculations. */
export const CurrencyInput = forwardRef<HTMLInputElement, CurrencyInputProps>(function CurrencyInput({
  currency,
  defaultValue = null,
  error,
  hint,
  id: providedId,
  label,
  locale,
  onBlur,
  onChange,
  onValueChange,
  value,
  wrapperClassName,
  ...props
}, ref) {
  const localization = useUiLocalization();
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const resolvedLocale = locale ?? localization.locale;
  const formatter = new Intl.NumberFormat(resolvedLocale, { style: "currency", currency });
  const [uncontrolledValue, setUncontrolledValue] = useState<number | null>(defaultValue);
  const [text, setText] = useState(() => formatValue(value ?? defaultValue, formatter));
  const [focused, setFocused] = useState(false);
  const numericValue = value ?? (value === null ? null : uncontrolledValue);
  const displayValue = focused ? text : formatValue(numericValue, formatter);

  function parse(input: string): number | null {
    const decimal = new Intl.NumberFormat(resolvedLocale).formatToParts(1.1).find((part) => part.type === "decimal")?.value ?? ".";
    const group = new Intl.NumberFormat(resolvedLocale).formatToParts(1000).find((part) => part.type === "group")?.value ?? ",";
    const normalized = input.replaceAll(group, "").replace(decimal, ".").replace(/[^0-9.-]/g, "");
    if (!normalized || normalized === "-" || normalized === ".") return null;
    const result = Number(normalized);
    return Number.isFinite(result) ? result : null;
  }
  function change(input: string) { setText(input); const next = parse(input); if (value === undefined) setUncontrolledValue(next); onValueChange?.(next); }
  function blur(event: FocusEvent<HTMLInputElement>) { setFocused(false); setText(formatValue(numericValue, formatter)); onBlur?.(event); }
  return <div className={[styles.root, wrapperClassName].filter(Boolean).join(" ")}><label className={styles.label} htmlFor={id}>{label}</label><input {...props} ref={ref} id={id} className={styles.input} type="text" inputMode="decimal" value={displayValue} aria-invalid={error ? true : undefined} aria-describedby={hint || error ? `${id}-description` : undefined} onFocus={() => { setFocused(true); setText(numericValue === null ? "" : String(numericValue)); }} onChange={(event) => { onChange?.(event); change(event.target.value); }} onBlur={blur} />{hint || error ? <p className={error ? styles.error : styles.hint} id={`${id}-description`} role={error ? "alert" : undefined}>{error ?? hint}</p> : null}</div>;
});

function formatValue(value: number | null | undefined, formatter: Intl.NumberFormat): string { return value === null || value === undefined ? "" : formatter.format(value); }
