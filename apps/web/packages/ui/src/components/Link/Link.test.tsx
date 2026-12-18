import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ExternalLink, Link } from "./index";

describe("Link", () => {
  it("keeps native anchor semantics and forwards refs", () => {
    const ref = { current: null };
    render(<Link ref={ref} href="/schools">Schools</Link>);

    expect(screen.getByRole("link", { name: "Schools" })).toHaveAttribute("href", "/schools");
    expect(ref.current).toBe(screen.getByRole("link", { name: "Schools" }));
  });

  it("adds safe rel values only when opening a new tab", () => {
    const { rerender } = render(<ExternalLink href="https://example.com">Guidance</ExternalLink>);
    expect(screen.getByRole("link", { name: "Guidance" })).not.toHaveAttribute("target");
    expect(screen.getByRole("link", { name: "Guidance" })).not.toHaveAttribute("rel");

    rerender(<ExternalLink href="https://example.com" openInNewTab>Guidance</ExternalLink>);
    expect(screen.getByRole("link", { name: "Guidance" })).toHaveAttribute("target", "_blank");
    expect(screen.getByRole("link", { name: "Guidance" })).toHaveAttribute("rel", "noopener noreferrer");
  });
});
