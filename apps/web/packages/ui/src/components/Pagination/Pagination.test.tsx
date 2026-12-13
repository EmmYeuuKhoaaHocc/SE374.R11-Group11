import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Pagination } from "./index";

describe("Pagination", () => {
  it("reports enabled page changes and marks the current page", async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    render(<Pagination page={3} totalPages={8} onPageChange={onPageChange} showFirstLast />);

    expect(screen.getByRole("button", { name: "Go to page 3" })).toHaveAttribute("aria-current", "page");
    await user.click(screen.getByRole("button", { name: "Go to page 4" }));
    expect(onPageChange).toHaveBeenCalledWith(4);
    expect(screen.getByText("…")).toBeVisible();
  });

  it("does not call back when disabled or when there are no pages", async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    const { rerender } = render(<Pagination page={1} totalPages={3} onPageChange={onPageChange} disabled />);
    await user.click(screen.getByRole("button", { name: "Go to page 2" }));
    expect(onPageChange).not.toHaveBeenCalled();

    rerender(<Pagination page={1} totalPages={0} onPageChange={onPageChange} />);
    expect(screen.queryByRole("button", { name: "Go to page 1" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });
});
