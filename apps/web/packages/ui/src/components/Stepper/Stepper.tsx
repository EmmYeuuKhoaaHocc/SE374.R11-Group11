import { forwardRef, useId, useState, type ComponentPropsWithRef, type ReactNode } from "react";

import { useUiLocalization } from "../../localization";
import styles from "./Stepper.module.css";

export interface StepperStep { id: string; label: ReactNode; description?: ReactNode; disabled?: boolean; }
export interface StepperProps extends Omit<ComponentPropsWithRef<"nav">, "children"> {
  steps: readonly StepperStep[];
  currentStep?: string;
  defaultStep?: string;
  onStepChange?: (id: string) => void;
  orientation?: "horizontal" | "vertical";
}

/** A presentational step indicator; workflow navigation remains owned by the application. */
export const Stepper = forwardRef<HTMLElement, StepperProps>(function Stepper({
  currentStep, defaultStep, onStepChange, orientation = "horizontal", steps, ...props
}, ref) {
  const localization = useUiLocalization();
  const labelId = useId();
  const [uncontrolledStep, setUncontrolledStep] = useState(defaultStep ?? steps[0]?.id);
  const activeId = currentStep ?? uncontrolledStep;
  const activeIndex = Math.max(0, steps.findIndex((step) => step.id === activeId));
  function select(id: string) { if (currentStep === undefined) setUncontrolledStep(id); onStepChange?.(id); }
  return <nav {...props} ref={ref} className={[styles.root, styles[orientation], props.className].filter(Boolean).join(" ")} aria-labelledby={labelId}><h2 className={styles.srOnly} id={labelId}>{localization.messages.stepper.progress}</h2><ol className={styles.list}>{steps.map((step, index) => { const completed = index < activeIndex; const current = index === activeIndex; const status = completed ? localization.messages.stepper.completed : current ? localization.messages.stepper.current : undefined; return <li key={step.id} className={[styles.step, completed ? styles.completed : "", current ? styles.current : ""].filter(Boolean).join(" ")}><button type="button" disabled={step.disabled} aria-current={current ? "step" : undefined} aria-describedby={step.description ? `${labelId}-${step.id}` : undefined} onClick={() => select(step.id)}><span className={styles.marker} aria-hidden="true">{completed ? "✓" : index + 1}</span><span><span className={styles.label}>{step.label}</span>{status ? <span className={styles.status}>{status}</span> : null}{step.description ? <span className={styles.description} id={`${labelId}-${step.id}`}>{step.description}</span> : null}</span></button></li>; })}</ol></nav>;
});
