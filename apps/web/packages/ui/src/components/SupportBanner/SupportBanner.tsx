import { forwardRef, type ComponentPropsWithRef, type ReactNode } from "react";

import styles from "./SupportBanner.module.css";

/** Props for the persistent View As banner. */
export interface SupportBannerProps extends Omit<ComponentPropsWithRef<"div">, "children"> {
  /** "Viewing as {name} ({role}) · read-only". */
  message: ReactNode;
  exitLabel: string;
  onExit: () => void;
  /** Disables Exit while the session is being ended. */
  exiting?: boolean;
  /** Label of the countdown, e.g. "Time left". */
  timeLabel?: string;
  /** Time left, already formatted, e.g. "29:41". Omit to hide the countdown. */
  timeRemaining?: string;
  /** Last minutes of the session: the countdown turns red and `warningText` is announced. */
  urgent?: boolean;
  /** Announced (assertively, once) when `urgent` turns on, e.g. "Your View As session ends in 5 minutes". */
  warningText?: string;
  /** Shows an Extend button when both are given. */
  extendLabel?: string;
  onExtend?: () => void;
  /** Disables Extend while the request is in flight. */
  extending?: boolean;
}

/**
 * The strip shown at the top of the app for the whole of a View As session. It has no close button on purpose: the
 * only way out is Exit, which ends the session on the server.
 *
 * @example
 * <SupportBanner message="Viewing as Alex (School user) · read-only" exitLabel="Exit" onExit={exit}
 *   timeLabel="Time left" timeRemaining="29:41" extendLabel="Extend" onExtend={extend} />
 */
export const SupportBanner = forwardRef<HTMLDivElement, SupportBannerProps>(function SupportBanner(
  {
    className,
    exitLabel,
    exiting = false,
    extendLabel,
    extending = false,
    message,
    onExit,
    onExtend,
    timeLabel,
    timeRemaining,
    urgent = false,
    warningText,
    ...props
  },
  ref,
) {
  const classes = [styles.root, urgent ? styles.urgent : "", className].filter(Boolean).join(" ");

  return (
    <div {...props} ref={ref} className={classes} role="status" aria-live="polite">
      <p className={styles.message}>{message}</p>
      {timeRemaining ? (
        <p className={styles.time}>
          {timeLabel ? `${timeLabel}: ` : null}
          {/* the visible clock changes every second, so it stays out of the live region */}
          <span className={styles.clock} aria-live="off">{timeRemaining}</span>
        </p>
      ) : null}
      {urgent && warningText ? <span className={styles.srOnly} role="alert">{warningText}</span> : null}
      {extendLabel && onExtend ? (
        <button className={styles.action} type="button" onClick={onExtend} disabled={extending || exiting}>
          {extendLabel}
        </button>
      ) : null}
      <button className={styles.action} type="button" onClick={onExit} disabled={exiting}>
        {exitLabel}
      </button>
    </div>
  );
});
