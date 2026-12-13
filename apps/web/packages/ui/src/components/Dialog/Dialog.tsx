import * as DialogPrimitive from "@radix-ui/react-dialog";
import { type ReactNode } from "react";

import { useUiLocalization } from "../../localization";
import styles from "./Dialog.module.css";

export interface DialogProps {
  /** Controlled open state. Omit this for uncontrolled usage. */
  open?: boolean;
  /** Initial open state for uncontrolled usage. */
  defaultOpen?: boolean;
  /** Called whenever Radix requests an open-state change. */
  onOpenChange?: (open: boolean) => void;
  /** Whether focus is trapped and outside interaction is modal. */
  modal?: boolean;
  /** Visible accessible title for the dialog. */
  title: ReactNode;
  /** Optional accessible description associated with the title. */
  description?: ReactNode;
  /** Optional trigger rendered through Radix `asChild`. */
  trigger?: ReactNode;
  /** Dialog body content. */
  children: ReactNode;
  /** Whether to render the built-in accessible close button. */
  showCloseButton?: boolean;
  /** Accessible name for the built-in close button. */
  closeLabel?: string;
  /** Class override for the dialog content surface. */
  contentClassName?: string;
  /** Class override for the modal overlay. */
  overlayClassName?: string;
}

/**
 * Accessible modal dialog backed by Radix Dialog.
 *
 * @example
 * <Dialog title="Edit profile" description="Update your details." trigger={<Button>Edit</Button>}>
 *   <ProfileForm />
 * </Dialog>
 */
export function Dialog({
  children,
  closeLabel,
  contentClassName,
  defaultOpen,
  description,
  modal = true,
  onOpenChange,
  open,
  overlayClassName,
  showCloseButton = true,
  title,
  trigger,
}: DialogProps) {
  const localized = useUiLocalization();
  const resolvedCloseLabel = closeLabel ?? localized.messages.dialog.close;
  const contentClasses = [styles.content, contentClassName].filter(Boolean).join(" ");
  const overlayClasses = [styles.overlay, overlayClassName].filter(Boolean).join(" ");

  return (
    <DialogPrimitive.Root
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      modal={modal}
    >
      {trigger ? <DialogPrimitive.Trigger asChild>{trigger}</DialogPrimitive.Trigger> : null}
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className={overlayClasses} />
        <DialogPrimitive.Content className={contentClasses}>
          <DialogPrimitive.Title className={styles.title}>{title}</DialogPrimitive.Title>
          {description ? (
            <DialogPrimitive.Description className={styles.description}>
              {description}
            </DialogPrimitive.Description>
          ) : null}
          <div className={styles.body}>{children}</div>
          {showCloseButton ? (
            <DialogPrimitive.Close asChild>
              <button className={styles.close} type="button" aria-label={resolvedCloseLabel}>
                <span aria-hidden="true">×</span>
              </button>
            </DialogPrimitive.Close>
          ) : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
