import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

function FoundationSmoke() {
  return (
    <button type="button" onClick={() => undefined}>
      UI foundation smoke test
    </button>
  );
}

describe("@neuroscan/ui test harness", () => {
  it("renders accessible React UI and handles interaction in jsdom", async () => {
    render(<FoundationSmoke />);

    const button = screen.getByRole("button", { name: "UI foundation smoke test" });
    expect(button).toBeVisible();

    await userEvent.setup().click(button);
    expect(button).toHaveTextContent("UI foundation smoke test");
  });
});
