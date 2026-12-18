import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Spinner } from "./Spinner";

describe("Spinner", () => {
  it("exposes a polite status with a configurable accessible label", () => {
    render(<Spinner label="Loading account details" size="lg" data-testid="spinner" />);

    expect(screen.getByRole("status", { name: "Loading account details" })).toBeVisible();
    expect(screen.getByTestId("spinner").className).toContain("sizeLg");
  });
});
