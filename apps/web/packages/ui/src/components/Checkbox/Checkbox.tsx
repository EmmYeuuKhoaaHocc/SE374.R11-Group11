import { forwardRef, useId, type ComponentPropsWithRef, type ReactNode } from "react";

import styles from "./Checkbox.module.css";

/** Props for a labelled native checkbox. */
export interface CheckboxProps extends Omit<ComponentPropsWithRef<"input">, "type"> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  wrapperClassName?: string;
}

/**
 * A native checkbox with a visible label and validation messaging.
 *
 * @example
 * <Checkbox label="I agree to the terms" checked={agreed} onChange={handleChange} />
 */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  {
    "aria-invalid": ariaInvalid,
    className,
    error,
    hint,
    id: providedId,
    label,
    required,
    wrapperClassName,
    ...props
  },
  ref,
) {
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = joinIds(props["aria-describedby"], hintId, errorId);
  const inputClasses = [styles.input, className].filter(Boolean).join(" ");
  const wrapperClasses = [styles.root, wrapperClassName].filter(Boolean).join(" ");

  return (
    <div className={wrapperClasses}>
      <label className={styles.label} htmlFor={id}>
        <input
          {...props}
          ref={ref}
          id={id}
          className={inputClasses}
          type="checkbox"
          required={required}
          aria-invalid={error ? true : ariaInvalid}
          aria-describedby={describedBy}
        />
        <span>{label}{required ? <span className={styles.required} aria-hidden="true"> *</span> : null}</span>
      </label>
      {hint ? <p className={styles.hint} id={hintId}>{hint}</p> : null}
      {error ? <p className={styles.error} id={errorId} role="alert">{error}</p> : null}
    </div>
  );
});

function joinIds(...ids: Array<string | undefined>): string | undefined {
  const presentIds = ids.filter((id): id is string => Boolean(id));
  return presentIds.length > 0 ? presentIds.join(" ") : undefined;
}
