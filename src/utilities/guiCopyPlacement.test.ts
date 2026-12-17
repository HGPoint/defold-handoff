import { annotateGUICopyOriginalOffset, calculateGUICopyOriginalOffset, formatGUICopyOriginalOffsetComment } from "utilities/guiCopyPlacement";
import { vector4 } from "utilities/math";
import { describe, expect, it } from "vitest";

function createSerializedGUI(data: string): SerializedGUIData {
  return { name: "button", data } as SerializedGUIData;
}

describe("calculateGUICopyOriginalOffset", () => {
  it("returns the shift from the copied position to the original position", () => {
    const offset = calculateGUICopyOriginalOffset(vector4(-50, 0, 0, 0), vector4(70, -40, 0, 0), 1);
    expect(offset).toEqual(vector4(120, -40, 0, 0));
  });

  it("applies the target scale ratio", () => {
    const offset = calculateGUICopyOriginalOffset(vector4(0), vector4(100, -60, 0, 0), 0.5);
    expect(offset).toEqual(vector4(50, -30, 0, 0));
  });

  it("snaps near-integer positions before subtracting", () => {
    const offset = calculateGUICopyOriginalOffset(vector4(0.0001, 0, 0, 0), vector4(10.9999, 5, 0, 0), 1);
    expect(offset).toEqual(vector4(11, 5, 0, 0));
  });

  it("drops z and w", () => {
    const offset = calculateGUICopyOriginalOffset(vector4(0, 0, 3, 1), vector4(1, 2, 7, 1), 1);
    expect(offset).toEqual(vector4(1, 2, 0, 0));
  });
});

describe("formatGUICopyOriginalOffsetComment", () => {
  it("writes a protobuf text comment line", () => {
    const comment = formatGUICopyOriginalOffsetComment(vector4(120, -40.5, 0, 0));
    expect(comment).toBe("# defold_handoff_original_offset: 120 -40.5\n");
  });
});

describe("annotateGUICopyOriginalOffset", () => {
  it("prepends the comment when there is an offset", () => {
    const gui = createSerializedGUI("nodes {\n}\n");
    const annotated = annotateGUICopyOriginalOffset(gui, vector4(1, 2, 0, 0));
    expect(annotated.data).toBe("# defold_handoff_original_offset: 1 2\nnodes {\n}\n");
    expect(gui.data).toBe("nodes {\n}\n");
  });

  it("leaves the copy unchanged without an offset", () => {
    const gui = createSerializedGUI("nodes {\n}\n");
    expect(annotateGUICopyOriginalOffset(gui, null)).toBe(gui);
  });
});
