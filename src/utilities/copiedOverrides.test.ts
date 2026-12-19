import config from "config/config.json";
import { toFigmaNodeId } from "utilities/figma";
import { isCopiedGUINodeOverrideData, resolveGUINodeOverridesDataKey, trySyncFollowingInstanceGUINodeData } from "utilities/guiOverrides";
import { afterEach, describe, expect, it } from "vitest";

type FakeNode = {
  id: string,
  type: string,
  parent: null,
  remote: boolean,
  pluginData: Record<string, string>,
  getPluginData: (key: string) => string,
  setPluginData: (key: string, value: string) => void,
  getMainComponentAsync?: () => Promise<FakeNode>,
};

/**
 * Creates a fake layer that stores plugin data.
 * @param id - Layer id.
 * @param type - Layer type.
 * @returns Fake layer.
 */
function createFakeNode(id: string, type: string): FakeNode {
  const node: FakeNode = {
    id,
    type,
    parent: null,
    remote: false,
    pluginData: {},
    getPluginData: key => node.pluginData[key] ?? "",
    setPluginData: (key, value) => { node.pluginData[key] = value; },
  };
  return node;
}

/**
 * Creates stored GUI node data.
 * @param figmaNodeId - Layer the data was written for.
 * @param scaleFactor - Scale factor.
 * @returns JSON plugin data.
 */
function createStoredData(figmaNodeId: string, scaleFactor: number): string {
  const data = { ...config.guiNodeDefaultValues, ...config.guiNodeDefaultSpecialValues, id: "button", type: "TYPE_BOX", figma_node_id: figmaNodeId, scale_factor: scaleFactor };
  return JSON.stringify(data);
}

/**
 * Installs a fake document root and returns it.
 * @returns Fake root.
 */
function installFakeRoot(): FakeNode {
  const root = createFakeNode("0:0", "DOCUMENT");
  (globalThis as unknown as { figma: unknown }).figma = { root };
  return root;
}

/**
 * Creates a main component and one of its instances.
 * @param instanceId - Instance id.
 * @param instanceData - Instance's stored GUI data.
 * @returns Component and instance.
 */
function createInstanceOf(instanceId: string, instanceData: string) {
  const component = createFakeNode("1:1", "COMPONENT");
  component.pluginData.defoldGUINode = createStoredData("1:1", 1);
  const instance = createFakeNode(instanceId, "INSTANCE");
  instance.pluginData.defoldGUINode = instanceData;
  instance.getMainComponentAsync = async () => component;
  return { component, instance };
}

describe("copied instance overrides", () => {
  afterEach(() => {
    delete (globalThis as unknown as { figma?: unknown }).figma;
  });

  it("should recognize data naming another instance with overrides", () => {
    const data = JSON.parse(createStoredData("2:2", 2)) as PluginGUINodeData;
    expect(isCopiedGUINodeOverrideData(data, "3:3", true)).toBe(true);
    expect(isCopiedGUINodeOverrideData(data, "2:2", true)).toBe(false);
    expect(isCopiedGUINodeOverrideData(data, "3:3", false)).toBe(false);
    expect(isCopiedGUINodeOverrideData(null, "3:3", true)).toBe(false);
  });

  it("should keep a pasted instance's own scale and mirror it under its new id", async () => {
    const root = installFakeRoot();
    root.pluginData[resolveGUINodeOverridesDataKey("2:2")] = createStoredData("2:2", 2);
    const { instance } = createInstanceOf("3:3", createStoredData("2:2", 2));
    await trySyncFollowingInstanceGUINodeData(instance as unknown as InstanceNode);
    const data = JSON.parse(instance.pluginData.defoldGUINode) as PluginGUINodeData;
    expect(data.scale_factor).toBe(2);
    expect(data.figma_node_id).toBe(toFigmaNodeId("3:3"));
    expect(root.pluginData[resolveGUINodeOverridesDataKey("3:3")]).toBeTruthy();
  });

  it("should still reset an instance whose data came from a component, such as after a variant switch", async () => {
    installFakeRoot();
    const { instance } = createInstanceOf("3:3", createStoredData("9:9", 2));
    await trySyncFollowingInstanceGUINodeData(instance as unknown as InstanceNode);
    const data = JSON.parse(instance.pluginData.defoldGUINode) as PluginGUINodeData;
    expect(data.scale_factor).toBe(1);
  });

  it("should leave an instance with its own mirrored overrides alone", async () => {
    const root = installFakeRoot();
    root.pluginData[resolveGUINodeOverridesDataKey("2:2")] = createStoredData("2:2", 2);
    const { instance } = createInstanceOf("2:2", createStoredData("2:2", 2));
    await trySyncFollowingInstanceGUINodeData(instance as unknown as InstanceNode);
    const data = JSON.parse(instance.pluginData.defoldGUINode) as PluginGUINodeData;
    expect(data.scale_factor).toBe(2);
  });
});
