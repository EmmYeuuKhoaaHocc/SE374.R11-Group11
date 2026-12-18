import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { SupportBanner } from "./SupportBanner";

describe("SupportBanner", () => {
  it("shows who is being viewed and offers only Exit", async () => {
    const onExit = vi.fn();
    render(<SupportBanner message="Viewing as Alex (School user) · read-only" exitLabel="Exit" onExit={onExit} />);

    expect(screen.getByRole("status")).toHaveTextContent("Viewing as Alex (School user) · read-only");
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /close|dismiss/i })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Exit" }));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it("disables Exit while the session is being ended", async () => {
    const onExit = vi.fn();
    render(<SupportBanner message="Viewing as Alex" exitLabel="Exit" onExit={onExit} exiting />);

    const exit = screen.getByRole("button", { name: "Exit" });
    expect(exit).toBeDisabled();
    await userEvent.click(exit);
    expect(onExit).not.toHaveBeenCalled();
  });

  it("shows the countdown and an Extend button next to Exit", async () => {
    const onExtend = vi.fn();
    render(
      <SupportBanner
        message="Viewing as Alex"
        exitLabel="Exit"
        onExit={vi.fn()}
        timeLabel="Time left"
        timeRemaining="29:41"
        extendLabel="Extend"
        onExtend={onExtend}
      />,
    );

    expect(screen.getByText("29:41")).toBeVisible();
    expect(screen.getByText(/Time left/)).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Extend" }));
    expect(onExtend).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("announces the warning once the last minutes begin, and only then", () => {
    const { rerender } = render(
      <SupportBanner message="Viewing as Alex" exitLabel="Exit" onExit={vi.fn()} timeRemaining="06:00" warningText="Ends in 5 minutes" />,
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    rerender(
      <SupportBanner message="Viewing as Alex" exitLabel="Exit" onExit={vi.fn()} timeRemaining="04:59" urgent warningText="Ends in 5 minutes" />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Ends in 5 minutes");
  });

  it("hides Extend without a handler and disables it while extending", () => {
    const { rerender } = render(<SupportBanner message="Viewing as Alex" exitLabel="Exit" onExit={vi.fn()} extendLabel="Extend" />);
    expect(screen.queryByRole("button", { name: "Extend" })).not.toBeInTheDocument();

    rerender(<SupportBanner message="Viewing as Alex" exitLabel="Exit" onExit={vi.fn()} extendLabel="Extend" onExtend={vi.fn()} extending />);
    expect(screen.getByRole("button", { name: "Extend" })).toBeDisabled();
  });
});
