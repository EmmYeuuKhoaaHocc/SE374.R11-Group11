import { forwardRef, useId, type ComponentPropsWithRef, type ReactNode } from "react";

import styles from "./Switch.module.css";

export interface SwitchProps extends Omit<ComponentPropsWithRef<"input">, "type"> {
  label: ReactNode;
  hint?: ReactNode;
  wrapperClassName?: string;
}

/** A native checkbox exposed with switch semantics. */
export const Switch = forwardRef<HTMLInputElement, SwitchProps>(function Switch({
  className,
  hint,
  id: providedId,
  label,
  wrapperClassName,
  ...props
}, ref) {
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const hintId = hint ? `${id}-hint` : undefined;
  return <div className={[styles.root, wrapperClassName].filter(Boolean).join(" ")}>
    <label className={styles.label} htmlFor={id}><input {...props} ref={ref} id={id} className={[styles.input, className].filter(Boolean).join(" ")} type="checkbox" role="switch" aria-describedby={hintId} /><span className={styles.track} aria-hidden="true"><span className={styles.thumb} /></span><span>{label}</span></label>
    {hint ? <p className={styles.hint} id={hintId}>{hint}</p> : null}
  </div>;
});
