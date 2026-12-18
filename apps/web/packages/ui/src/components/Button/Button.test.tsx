import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Button } from "./Button";

describe("Button", () => {
  it("defaults to a non-submitting button and handles keyboard activation", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(<Button onClick={onClick}>Save</Button>);
    const button = screen.getByRole("button", { name: "Save" });

    expect(button).toHaveAttribute("type", "button");
    await user.tab();
    await user.keyboard("{Enter}");

    expect(onClick).toHaveBeenCalledOnce();
  });

  it("disables interaction and exposes busy state while loading", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(
      <Button isLoading onClick={onClick} startIcon={<span>icon</span>}>
        Save
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Save" });

    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("supports semantic variants and forwarded native props", () => {
    render(
      <Button variant="danger" size="lg" aria-describedby="warning" data-testid="danger-button">
        Delete
      </Button>,
    );

    const button = screen.getByTestId("danger-button");
    expect(button.className).toContain("danger");
    expect(button.className).toContain("sizeLg");
    expect(button).toHaveAttribute("aria-describedby", "warning");
  });
});
