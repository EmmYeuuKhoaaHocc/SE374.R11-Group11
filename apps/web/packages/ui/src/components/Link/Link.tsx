import { forwardRef, type ComponentPropsWithRef, type ReactNode } from "react";

import styles from "./Link.module.css";

export type LinkProps = ComponentPropsWithRef<"a">;

/** A native anchor with the shared link treatment. Routing libraries can wrap or adapt it without a UI dependency. */
export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link({ className, ...props }, ref) {
  return <a {...props} ref={ref} className={[styles.root, className].filter(Boolean).join(" ")} />;
});

export interface ExternalLinkProps extends LinkProps {
  /** Opens a separate browsing context only when explicitly requested. */
  openInNewTab?: boolean;
  /** Optional visible external-link indicator. It is hidden from assistive technology. */
  showExternalIcon?: boolean;
}

/** A native external anchor that adds safe rel values only for a new-tab target. */
export const ExternalLink = forwardRef<HTMLAnchorElement, ExternalLinkProps>(function ExternalLink({
  children,
  className,
  openInNewTab = false,
  rel,
  showExternalIcon = true,
  target,
  ...props
}, ref) {
  const resolvedTarget = openInNewTab ? "_blank" : target;
  const resolvedRel = resolvedTarget === "_blank"
    ? Array.from(new Set([...(rel?.split(/\s+/).filter(Boolean) ?? []), "noopener", "noreferrer"])).join(" ")
    : rel;
  const content: ReactNode = showExternalIcon
    ? <>{children}<span className={styles.externalIcon} aria-hidden="true">↗</span></>
    : children;

  return (
    <a
      {...props}
      ref={ref}
      className={[styles.root, className].filter(Boolean).join(" ")}
      rel={resolvedRel}
      target={resolvedTarget}
    >
      {content}
    </a>
  );
});
