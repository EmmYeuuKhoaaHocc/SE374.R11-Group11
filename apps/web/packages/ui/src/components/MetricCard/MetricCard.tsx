import { forwardRef, useId, type ComponentPropsWithRef, type ReactNode } from "react";

import styles from "./MetricCard.module.css";

export type MetricCardTone = "neutral" | "info" | "success" | "warning" | "error";

export interface MetricCardProps
  extends Omit<ComponentPropsWithRef<"article">, "children" | "title"> {
  icon: ReactNode;
  label: ReactNode;
  value: ReactNode;
  unit?: ReactNode;
  hint?: ReactNode;
  tone?: MetricCardTone;
}

export const MetricCard = forwardRef<HTMLElement, MetricCardProps>(function MetricCard(
  { className, icon, label, value, unit, hint, tone = "neutral", ...props },
  ref,
) {
  const labelId = useId();
  return (
    <article
      {...props}
      ref={ref}
      className={[styles.root, className].filter(Boolean).join(" ")}
      aria-labelledby={props["aria-labelledby"] ?? labelId}
    >
      <div className={styles.header}>
        <span className={[styles.icon, styles[tone]].join(" ")} aria-hidden="true">
          {icon}
        </span>
        <span className={styles.label} id={labelId}>{label}</span>
      </div>
      <div className={styles.metric}>
        <strong className={styles.value}>{value}</strong>
        {unit !== undefined && unit !== null ? <span className={styles.unit}>{unit}</span> : null}
      </div>
      {hint !== undefined && hint !== null ? <span className={styles.hint}>{hint}</span> : null}
    </article>
  );
});

