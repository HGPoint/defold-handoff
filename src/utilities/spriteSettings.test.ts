import { areSpriteSettingsDefault, completeSpriteSettings, pickSpriteSettings, replaceSpriteName, resolveProportionalSize, resolveSpriteExportName, resolveSpriteRename, resolveSpriteResize, sanitizeSpriteName } from "utilities/spriteSettings";
import { describe, expect, it } from "vitest";

const DEFAULTS: SpriteSettingsData = { alias: "", exclude: false, theme: "" };

function size(x: number, y: number): Vector4 {
  return { x, y, z: 0, w: 0 };
}

describe("sanitizeSpriteName", () => {
  it("should remove variant separators and trim", () => {
    expect(sanitizeSpriteName(" a=b,c ")).toBe("abc");
  });
});

describe("replaceSpriteName", () => {
  it("should replace the sprite value", () => {
    expect(replaceSpriteName("Sprite=old", "new")).toBe("Sprite=new");
  });

  it("should keep other variant properties", () => {
    expect(replaceSpriteName("State=hover, Sprite=old", "new")).toBe("State=hover, Sprite=new");
  });

  it("should create the sprite property when it is missing", () => {
    expect(replaceSpriteName("old", "new")).toBe("Sprite=new");
  });
});

describe("resolveSpriteRename", () => {
  it("should rename to a free name", () => {
    expect(resolveSpriteRename("Sprite=old", "new", [ "other" ])).toBe("Sprite=new");
  });

  it("should refuse a name taken by another sprite of the atlas", () => {
    expect(resolveSpriteRename("Sprite=old", "other", [ "other" ])).toBeNull();
  });

  it("should refuse an empty or unchanged name", () => {
    expect(resolveSpriteRename("Sprite=old", " ", [])).toBeNull();
    expect(resolveSpriteRename("Sprite=old", "old", [])).toBeNull();
  });
});

describe("resolveSpriteResize", () => {
  it("should round the requested size", () => {
    expect(resolveSpriteResize({ width: 10, height: 10 }, size(20.4, 30.6))).toEqual({ width: 20, height: 31 });
  });

  it("should refuse sizes below one pixel", () => {
    expect(resolveSpriteResize({ width: 10, height: 10 }, size(0, 10))).toBeNull();
  });

  it("should ignore an unchanged size", () => {
    expect(resolveSpriteResize({ width: 10, height: 20 }, size(10, 20))).toBeNull();
  });
});

describe("resolveProportionalSize", () => {
  it("should scale the height with the width", () => {
    expect(resolveProportionalSize(size(100, 50), size(200, 50))).toEqual(size(200, 100));
  });

  it("should scale the width with the height", () => {
    expect(resolveProportionalSize(size(100, 50), size(100, 25))).toEqual(size(50, 25));
  });

  it("should keep both dimensions when both changed", () => {
    expect(resolveProportionalSize(size(100, 50), size(10, 10))).toEqual(size(10, 10));
  });
});

describe("resolveSpriteExportName", () => {
  it("should prefer the alias", () => {
    expect(resolveSpriteExportName("button", { alias: " button_alt " })).toBe("button_alt");
  });

  it("should fall back to the sprite name", () => {
    expect(resolveSpriteExportName("button", { alias: "" })).toBe("button");
    expect(resolveSpriteExportName("button", null)).toBe("button");
  });
});

describe("sprite settings", () => {
  it("should complete stored settings with defaults", () => {
    expect(completeSpriteSettings({ theme: "dark" }, DEFAULTS)).toEqual({ alias: "", exclude: false, theme: "dark" });
  });

  it("should pick only the stored settings", () => {
    const data = { id: "1:2", name: "button", atlas: "ui", size: size(1, 1), alias: "a", exclude: true, theme: "t" };
    expect(pickSpriteSettings(data)).toEqual({ alias: "a", exclude: true, theme: "t" });
  });

  it("should detect default settings", () => {
    expect(areSpriteSettingsDefault(DEFAULTS, DEFAULTS)).toBe(true);
    expect(areSpriteSettingsDefault({ ...DEFAULTS, exclude: true }, DEFAULTS)).toBe(false);
  });
});
