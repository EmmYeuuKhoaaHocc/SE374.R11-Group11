import { forwardRef, useId, useState, type ComponentPropsWithRef, type ReactNode } from "react";

import { useUiLocalization } from "../../localization";
import styles from "./PasswordInput.module.css";
import { IconButton } from "../IconButton";
import { Eye, EyeClosed } from "lucide-react";

export interface PasswordInputProps extends Omit<ComponentPropsWithRef<"input">, "type"> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  wrapperClassName?: string;
  visible?: boolean;
  defaultVisible?: boolean;
  onVisibleChange?: (visible: boolean) => void;
  showLabel?: string;
  hideLabel?: string;
}

/** A password field with a clearly labelled show/hide action. */
export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(function PasswordInput({
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  className,
  defaultVisible = false,
  error,
  hint,
  hideLabel,
  id: providedId,
  label,
  onVisibleChange,
  required,
  showLabel,
  visible,
  wrapperClassName,
  ...props
}, ref) {
  const localization = useUiLocalization();
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const [uncontrolledVisible, setUncontrolledVisible] = useState(defaultVisible);
  const isVisible = visible ?? uncontrolledVisible;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [ariaDescribedBy, hintId, errorId].filter(Boolean).join(" ") || undefined;
  const resolvedShowLabel = showLabel ?? localization.messages.passwordInput.show;
  const resolvedHideLabel = hideLabel ?? localization.messages.passwordInput.hide;

  function toggle() {
    const next = !isVisible;
    if (visible === undefined) setUncontrolledVisible(next);
    onVisibleChange?.(next);
  }

  return (
    <div className={[styles.root, wrapperClassName].filter(Boolean).join(" ")}>
      <label className={styles.label} htmlFor={id}>{label}{required ? <span aria-hidden="true"> *</span> : null}</label>
      <div className={styles.control}>
        <input {...props} ref={ref} id={id} className={[styles.input, className].filter(Boolean).join(" ")} type={isVisible ? "text" : "password"} required={required} aria-invalid={error ? true : ariaInvalid} aria-describedby={describedBy} />
        <IconButton type="button" className={styles.toggle} onClick={toggle} aria-label={isVisible ? resolvedHideLabel : resolvedShowLabel} aria-pressed={isVisible}>{isVisible ? <EyeClosed size={20} /> : <Eye size={20} />}</IconButton>
      </div>
      {hint ? <p className={styles.hint} id={hintId}>{hint}</p> : null}
      {error ? <p className={styles.error} id={errorId} role="alert">{error}</p> : null}
    </div>
  );
});
