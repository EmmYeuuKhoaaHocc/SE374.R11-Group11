import * as DialogPrimitive from "@radix-ui/react-dialog";
import { type ReactNode } from "react";

import { useUiLocalization } from "../../localization";
import styles from "./Drawer.module.css";

export type DrawerSide = "left" | "right" | "top" | "bottom";

export interface DrawerProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  trigger?: ReactNode;
  children: ReactNode;
  side?: DrawerSide;
  closeLabel?: string;
  contentClassName?: string;
}

/** A focus-trapped side panel built on the existing Radix Dialog dependency. */
export function Drawer({
  children,
  closeLabel,
  contentClassName,
  defaultOpen,
  description,
  onOpenChange,
  open,
  side = "right",
  title,
  trigger,
}: DrawerProps) {
  const localization = useUiLocalization();
  return (
    <DialogPrimitive.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      {trigger ? <DialogPrimitive.Trigger asChild>{trigger}</DialogPrimitive.Trigger> : null}
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className={styles.overlay} />
        <DialogPrimitive.Content className={[styles.content, styles[side], contentClassName].filter(Boolean).join(" ")}>
          <DialogPrimitive.Title className={styles.title}>{title}</DialogPrimitive.Title>
          {description ? <DialogPrimitive.Description className={styles.description}>{description}</DialogPrimitive.Description> : null}
          <div className={styles.body}>{children}</div>
          <DialogPrimitive.Close asChild><button className={styles.close} type="button" aria-label={closeLabel ?? localization.messages.drawer.close}>×</button></DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
