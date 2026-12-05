import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { debounced } from "./debounced";

describe("debounced", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("runs only the last job, once the wait has passed without another", () => {
    const runs: string[] = [];
    const saver = debounced(500);
    saver.schedule(() => runs.push("a"));
    vi.advanceTimersByTime(400);
    saver.schedule(() => runs.push("b"));
    vi.advanceTimersByTime(400);
    expect(runs).toEqual([]);
    vi.advanceTimersByTime(100);
    expect(runs).toEqual(["b"]);
  });

  it("runs the waiting job at once on flush, and never again", () => {
    const runs: string[] = [];
    const saver = debounced(500);
    saver.schedule(() => runs.push("a"));
    saver.flush();
    saver.flush();
    vi.advanceTimersByTime(1000);
    expect(runs).toEqual(["a"]);
  });

  it("drops the waiting job on cancel", () => {
    const runs: string[] = [];
    const saver = debounced(500);
    saver.schedule(() => runs.push("a"));
    saver.cancel();
    saver.flush();
    vi.advanceTimersByTime(1000);
    expect(runs).toEqual([]);
  });
});
