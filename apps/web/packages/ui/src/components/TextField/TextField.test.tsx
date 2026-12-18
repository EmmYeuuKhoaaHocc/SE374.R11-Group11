import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { TextField } from "./TextField";

describe("TextField", () => {
  it("associates label, hint, and error with the native input", () => {
    render(
      <TextField
        id="reference"
        label="Reference"
        hint="Use the receipt number"
        error="Reference is invalid"
        required
      />,
    );

    const input = screen.getByRole("textbox", { name: "Reference" });
    expect(input).toHaveAttribute("aria-describedby", "reference-hint reference-error");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Reference is invalid");
  });

  it("supports native controlled typing and disabled semantics", async () => {
    const user = userEvent.setup();
    function ControlledField() {
      const [value, setValue] = useState("");
      return <TextField label="Name" value={value} onChange={(event) => setValue(event.target.value)} />;
    }

    render(<ControlledField />);
    const input = screen.getByRole("textbox", { name: "Name" });

    await user.type(input, "Ada");

    expect(input).toHaveValue("Ada");

    render(<TextField label="Disabled name" disabled />);
    expect(screen.getByRole("textbox", { name: "Disabled name" })).toBeDisabled();
  });
});
