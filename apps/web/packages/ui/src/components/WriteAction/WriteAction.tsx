import { Children, cloneElement, isValidElement, type ReactElement } from "react";

import { useReadOnly } from "./read-only-context";
import styles from "./WriteAction.module.css";

export interface WriteActionProps {
  /** The single control (button, link-button, ...) that creates, changes, deletes, submits, publishes or pays. */
  children: ReactElement<{ disabled?: boolean; title?: string }>;
}

/**
 * Wraps one write control so it is disabled, with an explanatory tooltip, while the app is read-only (View As).
 * Outside read-only mode it renders the child untouched, so existing layouts and tests do not change. This is only
 * the visible half: the gateway rejects the request anyway.
 *
 * @example
 * <WriteAction><Button onClick={createClass}>Create class</Button></WriteAction>
 */
export function WriteAction({ children }: WriteActionProps) {
  const { readOnly, message } = useReadOnly();
  const child = Children.only(children);

  if (!readOnly || !isValidElement(child)) return child;

  // A disabled control swallows hover on some browsers, so the tooltip sits on a wrapper.
  return (
    <span className={styles.root} title={message}>
      {cloneElement(child, { disabled: true })}
    </span>
  );
}
