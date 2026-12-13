import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ConfirmDialog } from "./ConfirmDialog";

describe("ConfirmDialog", () => {
  it("opens, restores focus after cancel, and supports Escape", async () => {
    const user = userEvent.setup();

    render(
      <ConfirmDialog
        title="Delete draft?"
        description="This action cannot be undone."
        trigger={<button type="button">Delete</button>}
        onConfirm={() => undefined}
      />,
    );

    const trigger = screen.getByRole("button", { name: "Delete" });
    await user.click(trigger);
    expect(screen.getByRole("alertdialog", { name: "Delete draft?" })).toHaveAccessibleDescription(
      "This action cannot be undone.",
    );

    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it("keeps the dialog open while confirming, prevents repeats, and closes after success", async () => {
    const user = userEvent.setup();
    let resolveConfirm: (() => void) | undefined;
    const onConfirm = vi.fn(
      () => new Promise<void>((resolve) => {
        resolveConfirm = resolve;
      }),
    );

    render(
      <ConfirmDialog
        title="Submit application?"
        description="Your application will be submitted."
        trigger={<button type="button">Submit</button>}
        onConfirm={onConfirm}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Submit" }));
    const confirm = screen.getByRole("button", { name: "Confirm" });
    const cancel = screen.getByRole("button", { name: "Cancel" });
    await user.click(confirm);
    await user.click(confirm);

    expect(onConfirm).toHaveBeenCalledOnce();
    expect(confirm).toBeDisabled();
    expect(cancel).toBeDisabled();
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();

    resolveConfirm?.();
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });

  it("retains the alert dialog after a rejected confirmation and exposes destructive styling", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn().mockRejectedValueOnce(new Error("failure"));

    render(
      <ConfirmDialog
        title="Remove item?"
        description="The item will be removed."
        destructive
        confirmError="Removal failed. Try again."
        trigger={<button type="button">Remove</button>}
        onConfirm={onConfirm}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Remove" }));
    const confirm = screen.getByRole("button", { name: "Confirm" });
    expect(confirm.className).toContain("danger");
    await user.click(confirm);

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Removal failed. Try again."));
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});
