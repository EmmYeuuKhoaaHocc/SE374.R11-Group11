import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { IconButton } from "./IconButton";

describe("IconButton", () => {
  it("requires and exposes an accessible name", () => {
    render(
      <IconButton aria-label="Open menu">
        <span aria-hidden="true">☰</span>
      </IconButton>,
    );

    expect(screen.getByRole("button", { name: "Open menu" })).toBeVisible();
  });

  it("supports keyboard interaction and loading protection", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(
      <IconButton aria-label="Refresh" isLoading onClick={onClick}>
        ↻
      </IconButton>,
    );

    const button = screen.getByRole("button", { name: "Refresh" });
    expect(button).toBeDisabled();
    await user.tab();
    expect(button).not.toHaveFocus();
    expect(onClick).not.toHaveBeenCalled();
  });

  it("activates from the keyboard when enabled", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(
      <IconButton aria-label="Open menu" onClick={onClick}>
        ☰
      </IconButton>,
    );

    await user.tab();
    await user.keyboard("{Enter}");
    expect(onClick).toHaveBeenCalledOnce();
  });
});
