import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Button } from "../Button";
import { ReadOnlyProvider } from "./ReadOnlyProvider";
import { WriteAction } from "./WriteAction";

describe("WriteAction", () => {
  it("leaves the control untouched outside read-only mode", async () => {
    const onClick = vi.fn();
    render(<WriteAction><Button onClick={onClick}>Create class</Button></WriteAction>);

    const button = screen.getByRole("button", { name: "Create class" });
    expect(button).toBeEnabled();
    expect(button.parentElement?.getAttribute("title")).toBeNull();
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("disables the control with the reason as its tooltip in read-only mode", async () => {
    const onClick = vi.fn();
    render(
      <ReadOnlyProvider readOnly message="Read-only in View As">
        <WriteAction><Button onClick={onClick}>Create class</Button></WriteAction>
      </ReadOnlyProvider>,
    );

    const button = screen.getByRole("button", { name: "Create class" });
    expect(button).toBeDisabled();
    expect(button.parentElement).toHaveAttribute("title", "Read-only in View As");
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("is not read-only when the provider says so", () => {
    render(
      <ReadOnlyProvider readOnly={false} message="Read-only in View As">
        <WriteAction><Button>Create class</Button></WriteAction>
      </ReadOnlyProvider>,
    );

    expect(screen.getByRole("button", { name: "Create class" })).toBeEnabled();
  });
});
