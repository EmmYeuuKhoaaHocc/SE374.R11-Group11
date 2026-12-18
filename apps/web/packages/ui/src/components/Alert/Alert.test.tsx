import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Alert } from "./Alert";

describe("Alert", () => {
  it("uses alert semantics for errors and includes non-color text", () => {
    render(<Alert tone="error" heading="Unable to save">Try again later.</Alert>);

    expect(screen.getByRole("alert")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Unable to save" })).toBeVisible();
  });

  it("supports status semantics for informational messages", () => {
    render(<Alert tone="info">Your request is processing.</Alert>);

    expect(screen.getByRole("status")).toHaveTextContent("Your request is processing.");
    expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
  });
});
