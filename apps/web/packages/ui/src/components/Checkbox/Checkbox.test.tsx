import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { Checkbox } from "./Checkbox";

describe("Checkbox", () => {
  it("supports native checked state and keyboard interaction", async () => {
    const user = userEvent.setup();

    render(<Checkbox id="terms" label="Accept terms" hint="Required" error="Please accept" />);
    const checkbox = screen.getByRole("checkbox", { name: "Accept terms" });

    await user.click(checkbox);
    expect(checkbox).toBeChecked();
    expect(checkbox).toHaveAttribute("aria-describedby", "terms-hint terms-error");
    expect(checkbox).toHaveAttribute("aria-invalid", "true");
  });

  it("preserves disabled semantics", () => {
    render(<Checkbox label="Accept terms" disabled />);
    expect(screen.getByRole("checkbox", { name: "Accept terms" })).toBeDisabled();
  });
});
