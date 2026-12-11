import { hasDefaultSpriteInstanceName, parseSpriteName, shouldRenameToSpriteName } from "utilities/spriteName";
import { describe, expect, it } from "vitest";

describe("parseSpriteName", () => {
  it("should read the sprite variant value", () => {
    expect(parseSpriteName("Sprite=button_bg")).toBe("button_bg");
  });

  it("should trim spaces around the value", () => {
    expect(parseSpriteName("Sprite = icon_close ")).toBe("icon_close");
  });

  it("should find the sprite property among several variant properties", () => {
    expect(parseSpriteName("State=hover, Sprite=button_bg")).toBe("button_bg");
  });

  it("should fall back to the first property value when there is no sprite property", () => {
    expect(parseSpriteName("Image=coin")).toBe("coin");
  });

  it("should fall back to the whole name when the name is not a variant", () => {
    expect(parseSpriteName("coin")).toBe("coin");
  });

  it("should keep separators that are part of the value", () => {
    expect(parseSpriteName("Sprite=a=b")).toBe("a=b");
  });
});

describe("hasDefaultSpriteInstanceName", () => {
  it("should accept the atlas name", () => {
    expect(hasDefaultSpriteInstanceName("ui_atlas", "ui_atlas", "Sprite=coin")).toBe(true);
  });

  it("should accept the sprite component name", () => {
    expect(hasDefaultSpriteInstanceName("Sprite=coin", "ui_atlas", "Sprite=coin")).toBe(true);
  });

  it("should reject a name given by hand", () => {
    expect(hasDefaultSpriteInstanceName("coin_counter", "ui_atlas", "Sprite=coin")).toBe(false);
  });
});

describe("shouldRenameToSpriteName", () => {
  it("should rename when the names differ", () => {
    expect(shouldRenameToSpriteName("ui_atlas", "coin")).toBe(true);
  });

  it("should not rename when the names match", () => {
    expect(shouldRenameToSpriteName("coin", "coin")).toBe(false);
  });

  it("should not rename to an empty name", () => {
    expect(shouldRenameToSpriteName("ui_atlas", "")).toBe(false);
  });
});
