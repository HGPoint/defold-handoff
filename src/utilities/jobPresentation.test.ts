import { createJobPresentationTracker } from "utilities/jobPresentation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("job presentation", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("should resolve a wait when its revision or a later one is presented", async () => {
    const tracker = createJobPresentationTracker(500);
    const resolved: number[] = [];
    const first = tracker.waitFor(1).then(() => { resolved.push(1); });
    const second = tracker.waitFor(2).then(() => { resolved.push(2); });
    const third = tracker.waitFor(3).then(() => { resolved.push(3); });
    tracker.onPresented(2);
    await Promise.all([ first, second ]);
    expect(resolved).toEqual([ 1, 2 ]);
    tracker.onPresented(3);
    await third;
    expect(resolved).toEqual([ 1, 2, 3 ]);
  });

  it("should resolve a wait at once for a revision already presented", async () => {
    const tracker = createJobPresentationTracker(500);
    tracker.onPresented(4);
    await expect(tracker.waitFor(3)).resolves.toBeUndefined();
  });

  it("should resolve a wait after the timeout when the UI never answers", async () => {
    const tracker = createJobPresentationTracker(500);
    let isResolved = false;
    const waiting = tracker.waitFor(1).then(() => { isResolved = true; });
    await vi.advanceTimersByTimeAsync(499);
    expect(isResolved).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await waiting;
    expect(isResolved).toBe(true);
  });
});
