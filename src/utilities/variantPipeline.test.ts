import { reduceVariantValues } from "utilities/variantPipeline";
import { describe, expect, it } from "vitest";

type FakeInstance = {
  variantProperties: Record<string, string>,
  switches: string[],
  setProperties: (properties: Record<string, string>) => void,
}

function createInstance(variantProperties: Record<string, string>): FakeInstance {
  const instance: FakeInstance = {
    variantProperties: { ...variantProperties },
    switches: [],
    setProperties(properties) {
      Object.assign(instance.variantProperties, properties);
      const values = Object.values(properties);
      instance.switches.push(...values);
    },
  };
  return instance;
}

function asInstanceNode(instance: FakeInstance): InstanceNode {
  return instance as unknown as InstanceNode;
}

describe("reduceVariantValues", () => {
  it("collects a result per value and restores the initial value", async () => {
    const instance = createInstance({ State: "Default" });
    const layer = asInstanceNode(instance);
    const collectState = async (collected: string[]) => [ ...collected, instance.variantProperties.State ];
    const result = await reduceVariantValues(layer, "State", [ "Hover", "Pressed" ], [], collectState);
    expect(result).toEqual([ "Hover", "Pressed" ]);
    expect(instance.variantProperties.State).toBe("Default");
  });

  it("restores the initial value when a step fails", async () => {
    const instance = createInstance({ State: "Default" });
    const layer = asInstanceNode(instance);
    const failingStep = async (): Promise<string[]> => { throw new Error("export failed"); };
    const reduction = reduceVariantValues(layer, "State", [ "Hover" ], [], failingStep);
    await expect(reduction).rejects.toThrow("export failed");
    expect(instance.variantProperties.State).toBe("Default");
  });

  it("does not restore a property the instance did not have", async () => {
    const instance = createInstance({});
    const layer = asInstanceNode(instance);
    const keep = async (collected: string[]) => collected;
    await reduceVariantValues(layer, "State", [ "Hover" ], [], keep);
    expect(instance.switches).toEqual([ "Hover" ]);
  });
});
