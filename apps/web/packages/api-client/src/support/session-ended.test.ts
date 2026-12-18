import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { consumeSessionEndedNotice, reloadAfterSessionEnded, type KeyValueStorage } from "./session-ended";

function memoryStorage(): KeyValueStorage {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

describe("reloadAfterSessionEnded", () => {
  let storage: KeyValueStorage;

  beforeEach(() => {
    storage = memoryStorage();
  });

  afterEach(() => vi.useRealTimers());

  it("reloads and leaves a one-time notice for the reloaded page", () => {
    const reload = vi.fn();

    expect(reloadAfterSessionEnded(reload, storage)).toBe(true);

    expect(reload).toHaveBeenCalledTimes(1);
    expect(consumeSessionEndedNotice(storage)).toBe(true);
    expect(consumeSessionEndedNotice(storage)).toBe(false);
  });

  it("does not reload twice in a row, so a repeating signal cannot loop", () => {
    const reload = vi.fn();

    expect(reloadAfterSessionEnded(reload, storage)).toBe(true);
    expect(reloadAfterSessionEnded(reload, storage)).toBe(false);

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("reloads again once the guard window has passed", () => {
    vi.useFakeTimers();
    const reload = vi.fn();
    reloadAfterSessionEnded(reload, storage);

    vi.advanceTimersByTime(11_000);

    expect(reloadAfterSessionEnded(reload, storage)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it("ignores a stale notice from an earlier page", () => {
    vi.useFakeTimers();
    reloadAfterSessionEnded(vi.fn(), storage);

    vi.advanceTimersByTime(61_000);

    expect(consumeSessionEndedNotice(storage)).toBe(false);
  });

  it("has no notice when nothing ended", () => {
    expect(consumeSessionEndedNotice(storage)).toBe(false);
  });

  it("still reloads when storage is unavailable", () => {
    const reload = vi.fn();

    expect(reloadAfterSessionEnded(reload, null)).toBe(true);
    expect(consumeSessionEndedNotice(null)).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
