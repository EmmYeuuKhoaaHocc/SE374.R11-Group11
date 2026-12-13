import {
  cloneElement,
  forwardRef,
  isValidElement,
  useId,
  type ComponentPropsWithRef,
  type ReactElement,
  type ReactNode,
} from "react";

import styles from "./FormField.module.css";

/** Props for the generic field layout wrapper. */
export interface FormFieldProps extends Omit<ComponentPropsWithRef<"div">, "children"> {
  id?: string;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  children: ReactNode;
}

/**
 * Provides consistent label and validation messaging around a custom control.
 * Native controls should prefer `TextField`, `Textarea`, `Select`, or `Checkbox`,
 * which wire their own `aria-describedby` relationship automatically. For a
 * single custom control child, this wrapper also injects the stable id and
 * hint/error relationships automatically.
 *
 * @example
 * <FormField id="reference" label="Reference" error={error}>
 *   <CustomControl />
 * </FormField>
 */
type ControlProps = {
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  required?: boolean;
};

export const FormField = forwardRef<HTMLDivElement, FormFieldProps>(function FormField({
  children,
  className,
  error,
  hint,
  id,
  label,
  required,
  ...props
}: FormFieldProps, ref) {
  const generatedId = useId();
  const childProps = isValidElement(children) ? (children.props as ControlProps) : undefined;
  const controlId = id ?? childProps?.id ?? generatedId;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const describedBy = joinIds(childProps?.["aria-describedby"], hintId, errorId);
  const control = isValidElement(children)
    ? cloneElement(children as ReactElement<ControlProps>, {
      id: controlId,
      "aria-describedby": describedBy,
      "aria-invalid": error ? true : childProps?.["aria-invalid"],
      required: required ?? childProps?.required,
    })
    : children;
  const classes = [styles.root, className].filter(Boolean).join(" ");

  return (
    <div {...props} ref={ref} className={classes}>
      {label ? (
        <label className={styles.label} htmlFor={controlId}>
          {label}
          {required ? <span className={styles.required} aria-hidden="true"> *</span> : null}
        </label>
      ) : null}
      <div className={styles.control}>{control}</div>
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
  const presentIds = ids.filter((value): value is string => Boolean(value));
  return presentIds.length > 0 ? Array.from(new Set(presentIds)).join(" ") : undefined;
}
