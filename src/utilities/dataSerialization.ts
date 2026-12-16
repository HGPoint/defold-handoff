/**
 * Serializes properties into Defold text format.
 * @packageDocumentation
 */

import config from "config/config.json";
import { PROJECT_CONFIG } from "handoff/project";
import { areVectorsEqual, isVector4, readableNumber, readableQuaternion, readableVector, vector4 } from "utilities/math";
import { formattedNumber } from "utilities/text";

/**
 * Appends a serialized property.
 * @param serializedProperties - Serialized properties so far.
 * @param property - Property and value.
 * @param format - Whether to format numbers.
 * @returns Serialized properties.
 */
export function propertySerializer<T>(serializedProperties: string, [property, value]: [keyof T, T[keyof T]], format: boolean = true): string {
  if (hasPropertyValue(value)) {
    const serializedProperty = serializeProperty(property, value, format);
    if (!serializedProperty) {
      return serializedProperties;
    }
    return `${serializedProperties}${serializedProperty}\n`;
  }
  return serializedProperties;
}

/**
 * Checks whether a value is set.
 * @param value - Value.
 * @returns Whether it is not null or undefined.
 */
function hasPropertyValue<T>(value: T[keyof T]) {
  return value !== null && value !== undefined;
}

/**
 * Serializes a property by its type.
 * @param property - Property key.
 * @param value - Value.
 * @param format - Whether to format numbers.
 * @returns Serialized property.
 */
export function serializeProperty<T>(property: keyof T, value: T[keyof T], format: boolean = true): string {
  if (isSimpleProperty(value)) {
    return serializeSimpleProperty(property, value, format);
  } else if (isStringProperty(value)) {
    if (isQuotedProperty(property)) {
      return serializeQuotedProperty(property, value);
    }
    return serializeSimpleProperty(property, value, format);
  }
  else if (isVector4Property(value)) {
    return serializeVector4Property(property, value, format);
  }
  return "";
}

/**
 * Checks whether a value is a number or boolean.
 * @param value - Value to check.
 * @returns Whether the value is a number or boolean.
 */
function isSimpleProperty<T>(value: T[keyof T]): value is T[keyof T] & (number | boolean) {
  return typeof value === "number" || typeof value === "boolean";
}

/**
 * Checks whether a value is a string.
 * @param value - Value to check.
 * @returns Whether the value is a string.
 */
function isStringProperty<T>(value: T[keyof T]): value is T[keyof T] & string {
  return typeof value === "string";
}

/**
 * Checks whether a property is written quoted.
 * @param key - Property key.
 * @returns Whether to quote it.
 */
function isQuotedProperty<T>(key: (keyof T)) {
  return typeof key === "string" && !config.constKeys.includes(key);
}

/**
 * Checks whether a value is a Vector4.
 * @param value - Value to check.
 * @returns Whether the value is a Vector4.
 */
function isVector4Property<T>(value: T[keyof T]): value is T[keyof T] & Vector4 {
  return !!value && isVector4(value);
}

/**
 * Serializes a number or boolean property.
 * @param property - Property key.
 * @param value - Value.
 * @param format - Whether to format numbers.
 * @returns Serialized property.
 */
function serializeSimpleProperty<T>(property: keyof T, value: number | boolean | string, format: boolean = true): string {
  if (typeof value === "number") {
    const readableValue = readableNumber(value);
    const resolvedValue = format ? formattedNumber(readableValue) : readableValue;
    return `${property.toString()}: ${resolvedValue}`;
  }
  return `${property.toString()}: ${value}`;
}

/**
 * Serializes a quoted string property.
 * @param property - Property key.
 * @param value - Value.
 * @returns Serialized property.
 */
function serializeQuotedProperty<T>(property: keyof T, value: string): string {
  return `${property.toString()}: "${value}"`;
}

/**
 * Serializes a Vector4 property.
 * @param property - Property key.
 * @param value - Value.
 * @param format - Whether to format numbers.
 * @param defaultValue - Default omitted when default values are omitted.
 * @returns Serialized property.
 */
export function serializeVector4Property<T>(property: keyof T, value: Vector4, format: boolean = true, defaultValue: Vector4 = vector4(0)): string {
  const serializedValue = PROJECT_CONFIG.omitDefaultValues ? serializeOmittedVector4Value(value, defaultValue, format) : serializeVector4Value(value, format); 
  if (!serializedValue) {
    return "";
  }
  return `${property.toString()} ${serializedValue}`;
}

/**
 * Serializes a Vector4 value.
 * @param value - Value.
 * @param format - Whether to format numbers.
 * @returns Serialized value.
 */
function serializeVector4Value(value: Vector4, format: boolean = true): string {
  const { x, y, z, w } = readableVector(value);
  const resolvedX = format ? formattedNumber(x) : x;
  const resolvedY = format ? formattedNumber(y) : y;
  const resolvedZ = format ? formattedNumber(z) : z;
  const resolvedW = format ? formattedNumber(w) : w;
  return `{\n  x: ${resolvedX}\n  y: ${resolvedY}\n  z: ${resolvedZ}\n  w: ${resolvedW}\n}`;
}

/**
 * Serializes a Vector4 value, omitting it or its default components.
 * @param value - Value.
 * @param defaultValue - Default value.
 * @param format - Whether to format numbers.
 * @returns Serialized value, or empty if default.
 */
function serializeOmittedVector4Value(value: Vector4, defaultValue: Vector4 = vector4(0), format: boolean = true): string {
  const vector = readableVector(value);
  if (areVectorsEqual(vector, defaultValue)) {
    return "";
  }
  const { x, y, z, w } = vector;
  let serializedValue = "{\n";
  if (x !== defaultValue.x) {
    const formattedX = format ? formattedNumber(x) : x;
    serializedValue += `  x: ${formattedX}\n`;
  }
  if (y !== defaultValue.y) {
    const formattedY = format ? formattedNumber(y) : y;
    serializedValue += `  y: ${formattedY}\n`;
  }
  if (z !== defaultValue.z) {
    const formattedZ = format ? formattedNumber(z) : z;
    serializedValue += `  z: ${formattedZ}\n`;
  }
  if (w !== defaultValue.w) {
    const formattedW = format ? formattedNumber(w) : w;
    serializedValue += `  w: ${formattedW}\n`;
  }
  serializedValue += "}";
  return serializedValue;
}

/**
 * Serializes a quaternion property.
 * @param property - Property key.
 * @param value - Quaternion.
 * @param format - Whether to format numbers.
 * @param defaultValue - Default omitted when default values are omitted.
 * @returns Serialized property.
 */
export function serializeQuaternionProperty<T>(property: keyof T, value: Vector4, format: boolean = true, defaultValue: Vector4 = vector4(0)): string {
  const serializedValue = PROJECT_CONFIG.omitDefaultValues ? serializeOmittedQuaternionValue(value, defaultValue, format) : serializeQuaternionValue(value, format);
  if (!serializedValue) {
    return "";
  }
  return `${property.toString()} ${serializedValue}`;
}

/**
 * Serializes a quaternion value.
 * @param value - Quaternion.
 * @param format - Whether to format numbers.
 * @returns Serialized value.
 */
function serializeQuaternionValue(value: Vector4, format: boolean = true): string {
  const { x, y, z, w } = readableQuaternion(value);
  const resolvedX = format ? formattedNumber(x) : x;
  const resolvedY = format ? formattedNumber(y) : y;
  const resolvedZ = format ? formattedNumber(z) : z;
  const resolvedW = format ? formattedNumber(w) : w;
  return `{\n  x: ${resolvedX}\n  y: ${resolvedY}\n  z: ${resolvedZ}\n  w: ${resolvedW}\n}`;
}

/**
 * Serializes a quaternion value, or nothing if it is the default.
 * @param value - Quaternion.
 * @param defaultValue - Default value.
 * @param format - Whether to format numbers.
 * @returns Serialized value, or empty if default.
 */
function serializeOmittedQuaternionValue(value: Vector4, defaultValue: Vector4 = vector4(0), format: boolean = true): string {
  const quaternion = readableVector(value);
  if (areVectorsEqual(quaternion, defaultValue)) {
    return "";
  }
  const { x, y, z, w } = quaternion;
  let serializedValue = "{\n";
  if (x !== defaultValue.x) {
    const formattedX = format ? formattedNumber(x) : x;
    serializedValue += `  x: ${formattedX}\n`;
  }
  if (y !== defaultValue.y) {
    const formattedY = format ? formattedNumber(y) : y;
    serializedValue += `  y: ${formattedY}\n`;
  }
  if (z !== defaultValue.z) {
    const formattedZ = format ? formattedNumber(z) : z;
    serializedValue += `  z: ${formattedZ}\n`;
  }
  if (w !== defaultValue.w) {
    const formattedW = format ? formattedNumber(w) : w;
    serializedValue += `  w: ${formattedW}\n`;
  }
  serializedValue += "}";
  return serializedValue;
}