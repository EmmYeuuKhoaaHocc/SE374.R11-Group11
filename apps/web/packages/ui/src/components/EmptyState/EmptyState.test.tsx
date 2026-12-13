import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { EmptyState } from "./EmptyState";

describe("EmptyState", () => {
  it("provides a labelled section with descriptive and action content", () => {
    render(
      <EmptyState
        title="No results"
        description="Try changing your filters."
        icon={<span>?</span>}
        action={<button type="button">Reset filters</button>}
      />,
    );

    expect(screen.getByRole("region", { name: "No results" })).toBeVisible();
    expect(screen.getByText("Try changing your filters.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Reset filters" })).toBeVisible();
  });
});
