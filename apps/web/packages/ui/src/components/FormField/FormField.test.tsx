import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FormField } from "./FormField";

describe("FormField", () => {
  it("renders a label, custom control slot, hint, and error message", () => {
    render(
      <FormField id="reference" label="Reference" hint="Use the receipt number" error="Reference is required" required>
        <input id="reference" aria-describedby="reference-hint reference-error" />
      </FormField>,
    );

    expect(screen.getByRole("textbox")).toHaveAttribute("id", "reference");
    expect(document.querySelectorAll("#reference")).toHaveLength(1);
    expect(screen.getByText("Use the receipt number")).toHaveAttribute("id", "reference-hint");
    expect(screen.getByRole("alert")).toHaveTextContent("Reference is required");
  });

  it("wires a single custom control when no id is supplied", () => {
    render(
      <FormField label="School code" hint="Use the official code" error="School code is required" required>
        <input />
      </FormField>,
    );

    const input = screen.getByRole("textbox", { name: "School code" });
    expect(input).toHaveAttribute("id");
    expect(input).toHaveAttribute("aria-describedby", expect.stringContaining("-hint"));
    expect(input).toHaveAttribute("aria-describedby", expect.stringContaining("-error"));
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toBeRequired();
  });
});
