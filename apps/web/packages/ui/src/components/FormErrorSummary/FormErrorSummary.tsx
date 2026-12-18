import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  type ComponentPropsWithRef,
  type MouseEvent,
  type ReactNode,
} from "react";

import { useUiLocalization } from "../../localization";
import styles from "./FormErrorSummary.module.css";

export interface FormError {
  id: string;
  message: ReactNode;
  /** Generates a same-page link when `href` is not supplied. */
  fieldId?: string;
  href?: string;
  onSelect?: (error: FormError, event: MouseEvent<HTMLAnchorElement | HTMLButtonElement>) => void;
}

export interface FormErrorSummaryProps extends Omit<ComponentPropsWithRef<"section">, "children" | "title"> {
  errors: readonly FormError[];
  /** Explicit content wins over the global UI localization configuration. */
  heading?: ReactNode;
  focusOnMount?: boolean;
}

/** A localized, keyboard-accessible summary of form errors with optional field links. */
export const FormErrorSummary = forwardRef<HTMLElement, FormErrorSummaryProps>(function FormErrorSummary({
  errors,
  focusOnMount = false,
  heading,
  className,
  ...props
}, ref) {
  const localization = useUiLocalization();
  const headingId = useId();
  const summaryRef = useRef<HTMLElement>(null);
  const resolvedHeading = heading ?? localization.messages.formErrorSummary.heading;

  useEffect(() => {
    if (focusOnMount && errors.length > 0) summaryRef.current?.focus();
  }, [errors.length, focusOnMount]);

  if (errors.length === 0) return null;

  return (
    <section
      {...props}
      ref={(node) => {
        summaryRef.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      }}
      className={[styles.root, className].filter(Boolean).join(" ")}
      role="alert"
      aria-labelledby={headingId}
      tabIndex={-1}
    >
      <h2 className={styles.heading} id={headingId}>{resolvedHeading}</h2>
      <ul className={styles.list}>
        {errors.map((error) => {
          const href = error.href ?? (error.fieldId ? `#${error.fieldId}` : undefined);
          const handleSelect = (event: MouseEvent<HTMLAnchorElement | HTMLButtonElement>) => {
            error.onSelect?.(error, event);
          };

          return (
            <li key={error.id}>
              {href ? (
                <a className={styles.link} href={href} onClick={handleSelect}>{error.message}</a>
              ) : error.onSelect ? (
                <button className={styles.button} type="button" onClick={handleSelect}>{error.message}</button>
              ) : (
                <span>{error.message}</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
});
