import { forwardRef, type ComponentPropsWithRef, type ComponentType, type ReactNode } from "react";

import { useUiLocalization } from "../../localization";
import styles from "./Breadcrumb.module.css";

export interface BreadcrumbItem {
  label: ReactNode;
  href?: string;
  current?: boolean;
}

export interface BreadcrumbLinkProps {
  href?: string;
  className?: string;
  children: ReactNode;
}

export type BreadcrumbLinkComponent = ComponentType<BreadcrumbLinkProps>;

export interface BreadcrumbProps extends Omit<ComponentPropsWithRef<"nav">, "children"> {
  items: readonly BreadcrumbItem[];
  /** Accessible name for the navigation landmark. */
  ariaLabel?: string;
  /** Content rendered between items; it is always hidden from assistive technology. */
  separator?: ReactNode;
  /** Optional adapter for router or framework links. */
  linkComponent?: BreadcrumbLinkComponent;
}

/** A semantic breadcrumb navigation without router or URL ownership. */
export const Breadcrumb = forwardRef<HTMLElement, BreadcrumbProps>(function Breadcrumb({
  "aria-label": nativeAriaLabel,
  ariaLabel,
  className,
  items,
  linkComponent: LinkComponent,
  separator = "/",
  ...props
}, ref) {
  const localized = useUiLocalization();
  return (
    <nav
      {...props}
      ref={ref}
      className={[styles.root, className].filter(Boolean).join(" ")}
      aria-label={nativeAriaLabel ?? ariaLabel ?? localized.messages.breadcrumb.navigation}
    >
      <ol className={styles.list}>
        {items.map((item, index) => {
          const isCurrent = item.current ?? index === items.length - 1;
          const content = isCurrent ? (
            <span className={styles.label} aria-current="page" title={typeof item.label === "string" ? item.label : undefined}>
              {item.label}
            </span>
          ) : item.href ? (
            LinkComponent ? (
              <LinkComponent href={item.href} className={styles.link}>
                <span className={styles.label} title={typeof item.label === "string" ? item.label : undefined}>{item.label}</span>
              </LinkComponent>
            ) : (
              <a className={styles.link} href={item.href}>
                <span className={styles.label} title={typeof item.label === "string" ? item.label : undefined}>{item.label}</span>
              </a>
            )
          ) : (
            <span className={styles.label} title={typeof item.label === "string" ? item.label : undefined}>{item.label}</span>
          );

          return (
            <li className={styles.item} key={`${index}-${typeof item.label === "string" ? item.label : "item"}`}>
              {content}
              {index < items.length - 1 ? (
                <span className={styles.separator} aria-hidden="true">{separator}</span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
});
