import { SLICE9_VIEW_OPTIONS, isSlice9EditorView, resolveSlice9View } from "utilities/slice9View";
import { describe, expect, it } from "vitest";

describe("slice9View", () => {
  it("should resolve the editor view when the editor is shown", () => {
    expect(resolveSlice9View(true)).toBe("editor");
  });

  it("should resolve the regular view when the editor is hidden", () => {
    expect(resolveSlice9View(false)).toBe("regular");
  });

  it("should recognize only the editor view", () => {
    expect(isSlice9EditorView("editor")).toBe(true);
    expect(isSlice9EditorView("regular")).toBe(false);
  });

  it("should offer the regular view first, then the editor view", () => {
    const values = SLICE9_VIEW_OPTIONS.map(option => option.value);
    expect(values).toEqual([ "regular", "editor" ]);
  });

  it("should round-trip every offered view through the editor flag", () => {
    const views = SLICE9_VIEW_OPTIONS.map(option => option.value);
    const flags = views.map(isSlice9EditorView);
    const resolvedViews = flags.map(resolveSlice9View);
    expect(resolvedViews).toEqual(views);
  });
});
