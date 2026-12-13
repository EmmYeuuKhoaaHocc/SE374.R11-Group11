import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FormErrorSummary } from "./index";
import { UiLocalizationProvider } from "../../localization";

describe("FormErrorSummary", () => {
  it("renders nothing for an empty error collection", () => {
    const { container } = render(<FormErrorSummary errors={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("links errors to fields and resolves explicit, global, and fallback headings", () => {
    const onSelect = vi.fn();
    const { rerender } = render(
      <UiLocalizationProvider config={{ messages: { formErrorSummary: { heading: "Fix these fields" } } }}>
        <FormErrorSummary errors={[{ id: "name", fieldId: "school-name", message: "School name is required", onSelect }]} />
      </UiLocalizationProvider>,
    );

    expect(screen.getByRole("heading", { name: "Fix these fields" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "School name is required" })).toHaveAttribute("href", "#school-name");
    rerender(<FormErrorSummary heading="Validation errors" errors={[{ id: "name", message: "School name is required", onSelect }]} />);
    expect(screen.getByRole("heading", { name: "Validation errors" })).toBeInTheDocument();
    screen.getByRole("button", { name: "School name is required" }).click();
    expect(onSelect).toHaveBeenCalledOnce();

    rerender(<FormErrorSummary errors={[{ id: "name", message: "School name is required" }]} />);
    expect(screen.getByRole("heading", { name: "Please correct the following errors." })).toBeInTheDocument();
  });

  it("focuses the summary when requested", () => {
    render(<FormErrorSummary focusOnMount errors={[{ id: "name", message: "School name is required" }]} />);
    expect(screen.getByRole("alert")).toHaveFocus();
  });
});
