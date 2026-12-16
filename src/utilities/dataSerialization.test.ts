import { serializeQuaternionProperty, serializeVector4Property } from "utilities/dataSerialization";
import { vector4 } from "utilities/math";
import { afterEach, describe, expect, it } from "vitest";
import { PROJECT_CONFIG } from "utilities/projectSettings";

type SerializedSample = { position: Vector4, rotation: Vector4 }

const initialOmitDefaultValues = PROJECT_CONFIG.omitDefaultValues;

afterEach(() => {
  PROJECT_CONFIG.omitDefaultValues = initialOmitDefaultValues;
});

describe("serializeVector4Property", () => {
  it("serializes every component rounded to three decimals", () => {
    PROJECT_CONFIG.omitDefaultValues = false;
    const value = vector4(1.23456, 0, 0, 0);
    const serialized = serializeVector4Property<SerializedSample>("position", value, false);
    expect(serialized).toBe("position {\n  x: 1.235\n  y: 0\n  z: 0\n  w: 0\n}");
  });

  it("serializes only components that differ from the default", () => {
    PROJECT_CONFIG.omitDefaultValues = true;
    const value = vector4(0, 2, 0, 0);
    const serialized = serializeVector4Property<SerializedSample>("position", value, false);
    expect(serialized).toBe("position {\n  y: 2\n}");
  });

  it("omits a value equal to the default", () => {
    PROJECT_CONFIG.omitDefaultValues = true;
    const value = vector4(0);
    const serialized = serializeVector4Property<SerializedSample>("position", value, false);
    expect(serialized).toBe("");
  });
});

describe("serializeQuaternionProperty", () => {
  it("keeps five decimals when serializing every component", () => {
    PROJECT_CONFIG.omitDefaultValues = false;
    const value = vector4(0, 0, 0.0436194, 0.9990482);
    const serialized = serializeQuaternionProperty<SerializedSample>("rotation", value, false);
    expect(serialized).toBe("rotation {\n  x: 0\n  y: 0\n  z: 0.04362\n  w: 0.99905\n}");
  });

  it("keeps five decimals when omitting default components", () => {
    PROJECT_CONFIG.omitDefaultValues = true;
    const value = vector4(0, 0, 0.0436194, 0.9990482);
    const serialized = serializeQuaternionProperty<SerializedSample>("rotation", value, false);
    expect(serialized).toBe("rotation {\n  z: 0.04362\n  w: 0.99905\n}");
  });
});
