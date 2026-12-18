import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Badge } from "./Badge";

describe("Badge", () => {
  it("renders visible status text with the requested tone", () => {
    render(<Badge tone="success">Approved</Badge>);

    const badge = screen.getByText("Approved");
    expect(badge).toBeVisible();
    expect(badge.className).toContain("success");
  });
});
