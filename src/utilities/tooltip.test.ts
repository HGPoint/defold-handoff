import { calculateTooltipPosition, hideOwnTooltip, hideUnpinnedTooltip, isTooltipShownFor, showTooltip, toggleTooltipPin } from "utilities/tooltip";
import { describe, expect, it } from "vitest";

const ANCHOR: TooltipAnchorData = { top: 100, bottom: 120, left: 50, right: 70 };
const VIEWPORT: TooltipSizeData = { width: 300, height: 600 };

function createTooltip(ownerId: string, isPinned = false): TooltipData {
  return { ownerId, content: { text: `Tip of ${ownerId}.` }, anchor: ANCHOR, isPinned };
}

describe("tooltip state", () => {
  it("should show an unpinned tooltip when nothing is shown", () => {
    const tooltip = createTooltip("a", true);
    const state = showTooltip(null, tooltip);
    expect(state).toEqual({ ...tooltip, isPinned: false });
  });

  it("should replace another unpinned tooltip on show", () => {
    const current = createTooltip("a");
    const next = createTooltip("b");
    const state = showTooltip(current, next);
    expect(state?.ownerId).toBe("b");
  });

  it("should keep a tooltip pinned by another owner on show", () => {
    const pinned = createTooltip("a", true);
    const next = createTooltip("b");
    const state = showTooltip(pinned, next);
    expect(state).toBe(pinned);
  });

  it("should keep the pin of the owner's own tooltip on show", () => {
    const pinned = createTooltip("a", true);
    const next = createTooltip("a");
    const state = showTooltip(pinned, next);
    expect(state?.isPinned).toBe(true);
  });

  it("should pin a shown tooltip and unpin it on the next toggle", () => {
    const tooltip = createTooltip("a");
    const shownState = showTooltip(null, tooltip);
    const pinnedState = toggleTooltipPin(shownState, tooltip);
    const hiddenState = toggleTooltipPin(pinnedState, tooltip);
    expect(pinnedState?.isPinned).toBe(true);
    expect(hiddenState).toBeNull();
  });

  it("should replace a tooltip pinned by another owner on toggle", () => {
    const pinned = createTooltip("a", true);
    const next = createTooltip("b");
    const state = toggleTooltipPin(pinned, next);
    expect(state).toEqual({ ...next, isPinned: true });
  });

  it("should hide only the owner's unpinned tooltip", () => {
    const unpinned = createTooltip("a");
    const pinned = createTooltip("a", true);
    expect(hideUnpinnedTooltip(unpinned, "a")).toBeNull();
    expect(hideUnpinnedTooltip(pinned, "a")).toBe(pinned);
    expect(hideUnpinnedTooltip(unpinned, "b")).toBe(unpinned);
  });

  it("should hide the owner's tooltip even when pinned", () => {
    const pinned = createTooltip("a", true);
    expect(hideOwnTooltip(pinned, "a")).toBeNull();
    expect(hideOwnTooltip(pinned, "b")).toBe(pinned);
  });

  it("should tell whether the tooltip is shown for an owner", () => {
    const tooltip = createTooltip("a");
    expect(isTooltipShownFor(tooltip, "a")).toBe(true);
    expect(isTooltipShownFor(tooltip, "b")).toBe(false);
    expect(isTooltipShownFor(null, "a")).toBe(false);
  });
});

describe("tooltip position", () => {
  it("should place the tooltip below the anchor", () => {
    const position = calculateTooltipPosition(ANCHOR, { width: 100, height: 40 }, VIEWPORT);
    expect(position).toEqual({ top: 124, left: 50 });
  });

  it("should place the tooltip above the anchor when it does not fit below", () => {
    const anchor = { top: 550, bottom: 570, left: 50, right: 70 };
    const position = calculateTooltipPosition(anchor, { width: 100, height: 40 }, VIEWPORT);
    expect(position.top).toBe(506);
  });

  it("should stay below when it fits neither below nor above", () => {
    const position = calculateTooltipPosition(ANCHOR, { width: 100, height: 580 }, VIEWPORT);
    expect(position.top).toBe(124);
  });

  it("should shift the tooltip left to stay inside the viewport", () => {
    const anchor = { top: 100, bottom: 120, left: 250, right: 270 };
    const position = calculateTooltipPosition(anchor, { width: 100, height: 40 }, VIEWPORT);
    expect(position.left).toBe(190);
  });

  it("should keep the left margin when the tooltip is wider than the viewport", () => {
    const position = calculateTooltipPosition(ANCHOR, { width: 400, height: 40 }, VIEWPORT);
    expect(position.left).toBe(10);
  });
});
