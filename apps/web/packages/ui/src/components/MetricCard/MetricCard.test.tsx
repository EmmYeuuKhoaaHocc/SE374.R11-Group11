import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MetricCard } from "./MetricCard";

describe("MetricCard", () => {
  it("renders icon, label, value, hint and semantic tone", () => {
    render(<MetricCard icon={<span data-testid="icon">*</span>} label="Classes" value="35" unit="classes" hint="Across levels" tone="success" data-testid="metric" />);
    expect(screen.getByRole("article", { name: "Classes" })).toBeVisible();
    expect(screen.getByTestId("metric")).toHaveTextContent("Classes35classesAcross levels");
    expect(screen.getByTestId("icon")).toBeVisible();
  });

  it("supports an optional unit", () => {
    render(<MetricCard icon="*" label="Levels" value={6} unit="levels" data-testid="with-unit" />);
    expect(screen.getByTestId("with-unit")).toHaveTextContent("6levels");
  });
  it("forwards native article props and ref", () => {
    const ref = { current: null as HTMLElement | null };
    render(<MetricCard ref={ref} icon="*" label="Levels" value={6} data-testid="native" />);
    expect(screen.getByTestId("native")).toHaveAttribute("data-testid", "native");
    expect(ref.current).toBe(screen.getByTestId("native"));
  });
});
