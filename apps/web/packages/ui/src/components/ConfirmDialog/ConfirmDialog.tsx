import * as AlertDialogPrimitive from "@radix-ui/react-alert-dialog";
import { useState, type ReactNode } from "react";

import { useUiLocalization } from "../../localization";
import { Button } from "../Button";
import styles from "./ConfirmDialog.module.css";

export interface ConfirmDialogProps {
  /** Controlled open state. Omit this for internally managed open state. */
  open?: boolean;
  /** Initial open state for uncontrolled usage. */
  defaultOpen?: boolean;
  /** Called whenever the dialog requests an open-state change. */
  onOpenChange?: (open: boolean) => void;
  /** Visible accessible title. */
  title: ReactNode;
  /** Required accessible explanation of the confirmation. */
  description: ReactNode;
  /** Optional trigger rendered through Radix `asChild`. */
  trigger?: ReactNode;
  /** Optional additional body content between description and actions. */
  children?: ReactNode;
  /** Called once when confirmation begins; async rejection keeps the dialog open. */
  onConfirm: () => void | Promise<void>;
  /** External pending state for parent-managed async work. */
  isConfirming?: boolean;
  /** Text shown after a rejected confirmation. */
  confirmError?: ReactNode;
  /** Default is `Confirm`. */
  confirmLabel?: ReactNode;
  /** Default is `Cancel`. */
  cancelLabel?: ReactNode;
  /** Applies destructive intent styling to the confirm action. */
  destructive?: boolean;
  /** Class override for the alert dialog content surface. */
  contentClassName?: string;
  /** Class override for the overlay. */
  overlayClassName?: string;
}

/**
 * An accessible confirmation dialog that closes only after a successful confirmation.
 *
 * @example
 * <ConfirmDialog
 *   title="Delete draft?"
 *   description="This action cannot be undone."
 *   destructive
 *   trigger={<Button variant="danger">Delete</Button>}
 *   onConfirm={deleteDraft}
 * />
 */
export function ConfirmDialog({
  cancelLabel,
  children,
  confirmError,
  confirmLabel,
  contentClassName,
  defaultOpen = false,
  description,
  destructive = false,
  isConfirming = false,
  onConfirm,
  onOpenChange,
  open,
  overlayClassName,
  title,
  trigger,
}: ConfirmDialogProps) {
  const localized = useUiLocalization();
  const resolvedCancelLabel = cancelLabel ?? localized.messages.confirmDialog.cancel;
  const resolvedConfirmLabel = confirmLabel ?? localized.messages.confirmDialog.confirm;
  const isControlled = open !== undefined;
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const [internalPending, setInternalPending] = useState(false);
  const [hasConfirmError, setHasConfirmError] = useState(false);
  const resolvedOpen = isControlled ? open : internalOpen;
  const isPending = isConfirming || internalPending;
  const contentClasses = [styles.content, contentClassName].filter(Boolean).join(" ");
  const overlayClasses = [styles.overlay, overlayClassName].filter(Boolean).join(" ");
  const errorMessage = hasConfirmError
    ? confirmError ?? localized.messages.confirmDialog.error
    : null;

  function handleOpenChange(nextOpen: boolean) {
    if (isPending && !nextOpen) {
      return;
    }

    if (!isControlled) {
      setInternalOpen(nextOpen);
    }
    onOpenChange?.(nextOpen);
  }

  async function handleConfirm(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    if (isPending) {
      return;
    }

    setHasConfirmError(false);
    setInternalPending(true);
    try {
      await onConfirm();
      handleOpenChange(false);
    } catch {
      setHasConfirmError(true);
    } finally {
      setInternalPending(false);
    }
  }

  return (
    <AlertDialogPrimitive.Root
      open={resolvedOpen}
      onOpenChange={handleOpenChange}
    >
      {trigger ? <AlertDialogPrimitive.Trigger asChild>{trigger}</AlertDialogPrimitive.Trigger> : null}
      <AlertDialogPrimitive.Portal>
        <AlertDialogPrimitive.Overlay className={overlayClasses} />
        <AlertDialogPrimitive.Content
          className={contentClasses}
          onEscapeKeyDown={(event) => {
            if (isPending) {
              event.preventDefault();
            }
          }}
        >
          <AlertDialogPrimitive.Title className={styles.title}>{title}</AlertDialogPrimitive.Title>
          <AlertDialogPrimitive.Description className={styles.description}>
            {description}
          </AlertDialogPrimitive.Description>
          {children ? <div className={styles.body}>{children}</div> : null}
          {errorMessage ? <p className={styles.error} role="alert">{errorMessage}</p> : null}
          <div className={styles.actions}>
            <AlertDialogPrimitive.Cancel asChild>
              <Button variant="outline" disabled={isPending}>
                {resolvedCancelLabel}
              </Button>
            </AlertDialogPrimitive.Cancel>
            <AlertDialogPrimitive.Action asChild>
              <Button
                variant={destructive ? "danger" : "primary"}
                isLoading={isPending}
                onClick={handleConfirm}
              >
                {resolvedConfirmLabel}
              </Button>
            </AlertDialogPrimitive.Action>
          </div>
        </AlertDialogPrimitive.Content>
      </AlertDialogPrimitive.Portal>
    </AlertDialogPrimitive.Root>
  );
}
