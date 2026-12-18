import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Dialog } from "./Dialog";

describe("Dialog", () => {
  it("opens through its trigger, labels content, traps focus, and restores focus on Escape", async () => {
    const user = userEvent.setup();

    render(
      <Dialog
        title="Edit profile"
        description="Update your details."
        trigger={<button type="button">Open dialog</button>}
      >
        <input aria-label="Display name" />
      </Dialog>,
    );

    const trigger = screen.getByRole("button", { name: "Open dialog" });
    await user.click(trigger);

    expect(screen.getByRole("dialog", { name: "Edit profile" })).toHaveAccessibleDescription("Update your details.");
    const input = screen.getByRole("textbox", { name: "Display name" });
    expect(input).toHaveFocus();

    await user.tab();
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
    await user.tab();
    expect(input).toHaveFocus();

    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it("supports controlled open state and an accessible close button", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    render(
      <Dialog
        open
        onOpenChange={onOpenChange}
        title="Controlled dialog"
        trigger={<button type="button">Open</button>}
      >
        Content
      </Dialog>,
    );

    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("closes when the modal overlay is activated", async () => {
    const user = userEvent.setup();

    render(
      <Dialog title="Overlay dialog" trigger={<button type="button">Open overlay</button>}>
        Content
      </Dialog>,
    );

    await user.click(screen.getByRole("button", { name: "Open overlay" }));
    const overlay = document.querySelector<HTMLElement>('[data-state="open"][class*="overlay"]');
    expect(overlay).not.toBeNull();
    await user.click(overlay!);

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
