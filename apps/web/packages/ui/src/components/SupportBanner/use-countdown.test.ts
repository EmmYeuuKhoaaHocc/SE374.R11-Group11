import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { formatRemaining, useCountdown } from "./use-countdown";

describe("formatRemaining", () => {
  it.each([
    [1_781_000, "29:41"],
    [60_000, "01:00"],
    [59_001, "01:00"],
    [1_000, "00:01"],
    [0, "00:00"],
  ])("%i ms is %s", (ms, text) => {
    expect(formatRemaining(ms)).toBe(text);
  });
});

describe("useCountdown", () => {
  afterEach(() => vi.useRealTimers());

  it("counts down every second and stops at zero", () => {
    vi.useFakeTimers();
    const expires = new Date(Date.now() + 3000).toISOString();
    const { result } = renderHook(() => useCountdown(expires));

    expect(result.current).toBe(3000);
    act(() => void vi.advanceTimersByTime(1000));
    expect(result.current).toBe(2000);
    act(() => void vi.advanceTimersByTime(5000));
    expect(result.current).toBe(0);
  });
});
