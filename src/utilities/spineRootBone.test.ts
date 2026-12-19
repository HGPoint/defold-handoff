import { ensureSingleSpineRootBone, resolveUniqueSpineRootBoneName } from "utilities/spineRootBone";
import { describe, expect, it } from "vitest";

describe("ensureSingleSpineRootBone", () => {
  it("adds a root bone over several top-level bones", () => {
    const bones: SpineBoneData[] = [ { name: "window_art", x: 10 }, { name: "close", x: -5 }, { name: "icon", parent: "close" } ];
    expect(ensureSingleSpineRootBone(bones)).toEqual([
      { name: "root" },
      { name: "window_art", x: 10, parent: "root" },
      { name: "close", x: -5, parent: "root" },
      { name: "icon", parent: "close" },
    ]);
  });

  it("keeps a skeleton that already has one root", () => {
    const bones: SpineBoneData[] = [ { name: "window" }, { name: "close", parent: "window" } ];
    expect(ensureSingleSpineRootBone(bones)).toBe(bones);
  });
});

describe("resolveUniqueSpineRootBoneName", () => {
  it("avoids names already used by bones", () => {
    expect(resolveUniqueSpineRootBoneName([ { name: "root" }, { name: "root_1" } ])).toBe("root_2");
  });
});
