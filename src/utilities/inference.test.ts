import { inferTextPivot } from "utilities/inference";
import { describe, expect, it } from "vitest";

type TextAlignment = Pick<TextLayer, "textAlignVertical" | "textAlignHorizontal">;

function createTextLayer(alignment: TextAlignment): TextLayer {
  return alignment as TextLayer;
}

describe("inferTextPivot", () => {
  it.each<[ TextAlignment["textAlignVertical"], TextAlignment["textAlignHorizontal"], Pivot ]>([
    [ "TOP", "LEFT", "PIVOT_NW" ],
    [ "TOP", "CENTER", "PIVOT_N" ],
    [ "TOP", "RIGHT", "PIVOT_NE" ],
    [ "TOP", "JUSTIFIED", "PIVOT_NW" ],
    [ "CENTER", "LEFT", "PIVOT_W" ],
    [ "CENTER", "CENTER", "PIVOT_CENTER" ],
    [ "CENTER", "RIGHT", "PIVOT_E" ],
    [ "CENTER", "JUSTIFIED", "PIVOT_W" ],
    [ "BOTTOM", "LEFT", "PIVOT_SW" ],
    [ "BOTTOM", "CENTER", "PIVOT_S" ],
    [ "BOTTOM", "RIGHT", "PIVOT_SE" ],
    [ "BOTTOM", "JUSTIFIED", "PIVOT_SW" ],
  ])("should infer the pivot of %s %s text", (textAlignVertical, textAlignHorizontal, pivot) => {
    const layer = createTextLayer({ textAlignVertical, textAlignHorizontal });
    const inferredPivot = inferTextPivot(layer);
    expect(inferredPivot).toBe(pivot);
  });
});
