import { forwardRef, useId, useState, type ComponentPropsWithRef, type ReactNode } from "react";

import styles from "./RadioGroup.module.css";

export interface RadioOption {
  value: string;
  label: ReactNode;
  disabled?: boolean;
}

/** Props for a semantically grouped native radio set. */
export interface RadioGroupProps extends Omit<ComponentPropsWithRef<"fieldset">, "children" | "onChange"> {
  name: string;
  label: ReactNode;
  options: readonly RadioOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
}

/**
 * A controlled or uncontrolled native radio group.
 *
 * @example
 * <RadioGroup name="contact" label="Preferred contact" options={options} onValueChange={setContact} />
 */
export const RadioGroup = forwardRef<HTMLFieldSetElement, RadioGroupProps>(function RadioGroup({
  "aria-describedby": ariaDescribedby,
  "aria-invalid": ariaInvalid,
  className,
  defaultValue,
  disabled,
  error,
  hint,
  label,
  name,
  onValueChange,
  options,
  required,
  value,
  ...props
}: RadioGroupProps, ref) {
  const groupId = useId();
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const selectedValue = value ?? uncontrolledValue;
  const hintId = hint ? `${groupId}-hint` : undefined;
  const errorId = error ? `${groupId}-error` : undefined;
  const classes = [styles.root, className].filter(Boolean).join(" ");
  const describedBy = [ariaDescribedby, hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <fieldset
      {...props}
      ref={ref}
      className={classes}
      disabled={disabled}
      aria-describedby={describedBy}
      aria-invalid={error ? true : ariaInvalid}
    >
      <legend className={styles.legend}>{label}{required ? <span className={styles.required} aria-hidden="true"> *</span> : null}</legend>
      <div className={styles.options}>
        {options.map((option, index) => {
          const optionId = `${groupId}-${index}`;
          return (
            <label className={styles.option} htmlFor={optionId} key={option.value}>
              <input
                id={optionId}
                className={styles.input}
                type="radio"
                name={name}
                value={option.value}
                checked={selectedValue === option.value}
                onChange={() => {
                  if (value === undefined) {
                    setUncontrolledValue(option.value);
                  }
                  onValueChange?.(option.value);
                }}
                disabled={disabled || option.disabled}
                required={required && index === 0}
              />
              <span>{option.label}</span>
            </label>
          );
        })}
      </div>
      {hint ? <p className={styles.hint} id={hintId}>{hint}</p> : null}
      {error ? <p className={styles.error} id={errorId} role="alert">{error}</p> : null}
    </fieldset>
  );
});
