import { clearMainComponentCache, findMainFigmaComponent, withMainComponentCache } from "utilities/figma";
import { extractGUIResourceData } from "utilities/guiResources";
import { PROJECT_CONFIG } from "utilities/projectSettings";
import { afterEach, describe, expect, it } from "vitest";

type FakeLookups = { count: number };

/**
 * Creates a fake instance that counts its main component lookups and variant switches.
 * @param id - Instance id.
 * @param overrides - Fields to add or replace.
 * @returns Instance and its counters.
 */
function createFakeInstance(id: string, overrides: Record<string, unknown> = {}) {
  const lookups: FakeLookups = { count: 0 };
  const switches: string[] = [];
  const instance = {
    id,
    type: "INSTANCE",
    visible: true,
    children: [],
    variantProperties: { State: "Default" },
    getPluginData: () => "",
    getMainComponentAsync: async () => {
      lookups.count += 1;
      return null;
    },
    setProperties: (properties: Record<string, string>) => {
      switches.push(Object.values(properties).join());
    },
    ...overrides,
  };
  return { instance: instance as unknown as InstanceNode, lookups, switches };
}

describe("main component cache", () => {
  it("should look up every time outside an export", async () => {
    const { instance, lookups } = createFakeInstance("1:1");
    await findMainFigmaComponent(instance);
    await findMainFigmaComponent(instance);
    expect(lookups.count).toBe(2);
  });

  it("should look up once per export, also for parallel calls", async () => {
    const { instance, lookups } = createFakeInstance("1:1");
    await withMainComponentCache(async () => {
      await Promise.all([ findMainFigmaComponent(instance), findMainFigmaComponent(instance) ]);
      await findMainFigmaComponent(instance);
    });
    expect(lookups.count).toBe(1);
  });

  it("should look up again after the cache is cleared", async () => {
    const { instance, lookups } = createFakeInstance("1:1");
    await withMainComponentCache(async () => {
      await findMainFigmaComponent(instance);
      clearMainComponentCache();
      await findMainFigmaComponent(instance);
    });
    expect(lookups.count).toBe(2);
  });

  it("should keep the cache for the outer export when an inner one ends, and drop it after", async () => {
    const { instance, lookups } = createFakeInstance("1:1");
    await withMainComponentCache(async () => {
      await withMainComponentCache(async () => {
        await findMainFigmaComponent(instance);
      });
      await findMainFigmaComponent(instance);
    });
    await findMainFigmaComponent(instance);
    expect(lookups.count).toBe(2);
  });
});

describe("GUI resource walk", () => {
  const originalFonts = [ ...PROJECT_CONFIG.fontFamilies ];

  afterEach(() => {
    PROJECT_CONFIG.fontFamilies = originalFonts;
  });

  it("should switch each export variant once for textures, fonts and Spine scenes together", async () => {
    PROJECT_CONFIG.fontFamilies = [ { id: "main", name: "Main" } as ProjectFontData ];
    const text = { id: "1:2", type: "TEXT", visible: true, getPluginData: () => "" };
    const guiNodeData = JSON.stringify({ export_variants: "State=A,State=B" });
    const { instance, switches } = createFakeInstance("1:1", {
      children: [ text ],
      getPluginData: (key: string) => key === "defoldGUINode" ? guiNodeData : "",
    });
    const resources = await extractGUIResourceData({ layer: instance, skipVariants: false, textAsSprites: false, textSpriteDataKey: "defoldGUINode" });
    expect(switches).toEqual([ "A", "B", "Default" ]);
    expect(Object.keys(resources.fonts)).toEqual([ "Main" ]);
    expect(resources.spines).toEqual({});
  });

  it("should not switch variants when asked to skip them", async () => {
    const guiNodeData = JSON.stringify({ export_variants: "State=A" });
    const { instance, switches } = createFakeInstance("1:1", {
      getPluginData: (key: string) => key === "defoldGUINode" ? guiNodeData : "",
    });
    await extractGUIResourceData({ layer: instance, skipVariants: true, textAsSprites: false, textSpriteDataKey: "defoldGUINode" });
    expect(switches).toEqual([]);
  });
});
