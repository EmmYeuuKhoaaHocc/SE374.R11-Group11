import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { Select } from "./Select";

describe("Select", () => {
  it("uses a native select with associated messages and keyboard selection", async () => {
    const user = userEvent.setup();

    render(
      <Select id="status" label="Status" hint="Choose a status" error="Status is required">
        <option value="">Choose one</option>
        <option value="open">Open</option>
        <option value="closed">Closed</option>
      </Select>,
    );

    const select = screen.getByRole("combobox", { name: "Status" });
    await user.selectOptions(select, "open");

    expect(select).toHaveValue("open");
    expect(select).toHaveAttribute("aria-describedby", "status-hint status-error");
    expect(select).toHaveAttribute("aria-invalid", "true");
  });
});
