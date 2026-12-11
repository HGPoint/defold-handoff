import { matchesVariantProperties, resolveExportedVariantProperties } from "utilities/exportVariantPlan";
import { describe, expect, it } from "vitest";

describe("resolveExportedVariantProperties", () => {
  it("should switch one exported property at a time, keeping the others", () => {
    const initialProperties = { State: "Idle", Size: "Big" };
    const exportVariants = { State: [ "Pressed", "Disabled" ] };
    expect(resolveExportedVariantProperties(initialProperties, exportVariants)).toEqual([
      { State: "Idle", Size: "Big" },
      { State: "Pressed", Size: "Big" },
      { State: "Disabled", Size: "Big" },
    ]);
  });

  it("should give only the variant in use without exported variants", () => {
    expect(resolveExportedVariantProperties({ State: "Idle" }, {})).toEqual([ { State: "Idle" } ]);
  });
});

describe("matchesVariantProperties", () => {
  it("should match when every wanted property is equal", () => {
    expect(matchesVariantProperties({ State: "Idle", Size: "Big" }, { State: "Idle", Size: "Big" })).toBe(true);
    expect(matchesVariantProperties({ State: "Idle", Size: "Big" }, { State: "Pressed", Size: "Big" })).toBe(false);
  });
});
