import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { Textarea } from "./Textarea";

describe("Textarea", () => {
  it("supports multiline keyboard input and validation messaging", async () => {
    const user = userEvent.setup();

    render(<Textarea id="notes" label="Notes" hint="Optional" error="Too long" rows={4} />);
    const textarea = screen.getByRole("textbox", { name: "Notes" });

    await user.type(textarea, "First line{Enter}Second line");
    expect(textarea).toHaveValue("First line\nSecond line");
    expect(textarea).toHaveAttribute("aria-describedby", "notes-hint notes-error");
    expect(textarea).toHaveAttribute("aria-invalid", "true");
  });
});
