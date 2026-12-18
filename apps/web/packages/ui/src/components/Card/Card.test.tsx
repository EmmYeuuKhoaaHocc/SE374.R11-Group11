import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Card } from "./Card";

describe("Card", () => {
  it("renders composable surface slots and native article attributes", () => {
    render(
      <Card heading="Account" description="Summary" header={<span>Header action</span>} footer={<span>Footer</span>} data-testid="card">
        Details
      </Card>,
    );

    expect(screen.getByRole("article", { name: "Account" })).toBeVisible();
    expect(screen.getByTestId("card")).toHaveTextContent("Header actionAccountSummaryDetailsFooter");
  });
});
