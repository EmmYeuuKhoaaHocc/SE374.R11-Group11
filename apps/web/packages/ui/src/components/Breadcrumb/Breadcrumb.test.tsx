import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Breadcrumb } from "./index";

describe("Breadcrumb", () => {
  it("renders semantic navigation, links, and a current page", () => {
    render(
      <Breadcrumb
        items={[{ label: "Home", href: "/" }, { label: "Requests", href: "/requests" }, { label: "EDU-001" }]}
      />,
    );

    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toBeVisible();
    expect(screen.getAllByRole("link")).toHaveLength(2);
    expect(screen.getByText("EDU-001")).toHaveAttribute("aria-current", "page");
    expect(screen.getAllByText("/")).toHaveLength(2);
  });

  it("supports a custom link component", () => {
    function AppLink({ href, children, className }: { href?: string; children: React.ReactNode; className?: string }) {
      return <a href={`#${href ?? ""}`} className={className} data-custom-link>{children}</a>;
    }

    render(<Breadcrumb linkComponent={AppLink} items={[{ label: "Home", href: "/" }, { label: "Current" }]} />);
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "#/");
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("data-custom-link");
  });
});
