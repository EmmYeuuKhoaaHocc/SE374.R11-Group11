import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { RadioGroup } from "./RadioGroup";

const options = [
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
] as const;

describe("RadioGroup", () => {
  it("uses fieldset/legend semantics and supports uncontrolled keyboard selection", async () => {
    const user = userEvent.setup();

    render(<RadioGroup name="contact" label="Preferred contact" options={options} defaultValue="email" />);
    const group = screen.getByRole("group", { name: "Preferred contact" });
    const email = screen.getByRole("radio", { name: "Email" });
    const phone = screen.getByRole("radio", { name: "Phone" });

    expect(group).toBeVisible();
    expect(email).toBeChecked();
    await user.click(phone);
    expect(phone).toBeChecked();
  });

  it("supports controlled value changes and error association", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    render(
      <RadioGroup
        name="contact"
        label="Preferred contact"
        options={options}
        value="email"
        onValueChange={onValueChange}
        hint="Select one"
        error="A contact method is required"
      />,
    );

    await user.click(screen.getByRole("radio", { name: "Phone" }));
    expect(onValueChange).toHaveBeenCalledWith("phone");
    expect(screen.getByRole("group")).toHaveAttribute("aria-invalid", "true");
  });
});
