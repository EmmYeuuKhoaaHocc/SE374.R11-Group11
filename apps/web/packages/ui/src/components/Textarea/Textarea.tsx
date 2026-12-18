import { forwardRef, useId, type ComponentPropsWithRef, type ReactNode } from "react";

import styles from "./Textarea.module.css";

/** Props for a labelled native multiline text input. */
export interface TextareaProps extends ComponentPropsWithRef<"textarea"> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  wrapperClassName?: string;
}

/**
 * A labelled native textarea with hint/error associations.
 *
 * @example
 * <Textarea label="Notes" rows={4} value={notes} onChange={handleChange} />
 */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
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
        {label}
        {required ? <span className={styles.required} aria-hidden="true"> *</span> : null}
      </label>
      <textarea
        {...props}
        ref={ref}
        id={id}
        className={inputClasses}
        required={required}
        aria-invalid={error ? true : ariaInvalid}
        aria-describedby={describedBy}
      />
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
});

function joinIds(...ids: Array<string | undefined>): string | undefined {
  const presentIds = ids.filter((id): id is string => Boolean(id));
  return presentIds.length > 0 ? presentIds.join(" ") : undefined;
}
