/**
 * Serializes properties into Defold text format.
 * @packageDocumentation
 */

import config from "config/config.json";
import { areVectorsEqual, isVector4, readableNumber, readableQuaternion, readableVector, vector4 } from "utilities/math";
import { PROJECT_CONFIG } from "utilities/projectSettings";
import { formattedNumber } from "utilities/text";

/**
 * Key of a vector component.
 */
type VectorComponent = "x" | "y" | "z" | "w"

/**
 * Rounds a vector for output.
 */
type VectorRounding = (vector: Vector4) => Vector4

/**
 * Vector components in serialization order.
 */
const VECTOR_COMPONENTS: readonly VectorComponent[] = [ "x", "y", "z", "w" ];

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
 * Serializes a Vector4 property, rounded to three decimals.
 * @param property - Property key.
 * @param value - Value.
 * @param format - Whether to format numbers.
 * @param defaultValue - Default omitted when default values are omitted.
 * @returns Serialized property.
 */
export function serializeVector4Property<T>(property: keyof T, value: Vector4, format: boolean = true, defaultValue: Vector4 = vector4(0)): string {
  return serializeRoundedVectorProperty(property, value, readableVector, format, defaultValue);
}

/**
 * Serializes a quaternion property, rounded to five decimals.
 * @param property - Property key.
 * @param value - Value.
 * @param format - Whether to format numbers.
 * @param defaultValue - Default omitted when default values are omitted.
 * @returns Serialized property.
 */
export function serializeQuaternionProperty<T>(property: keyof T, value: Vector4, format: boolean = true, defaultValue: Vector4 = vector4(0)): string {
  return serializeRoundedVectorProperty(property, value, readableQuaternion, format, defaultValue);
}

/**
 * Serializes a vector property after rounding it.
 * @param property - Property key.
 * @param value - Value.
 * @param roundVector - Rounding applied before serializing and comparing with the default.
 * @param format - Whether to format numbers.
 * @param defaultValue - Default omitted when default values are omitted.
 * @returns Serialized property, or an empty string when omitted.
 */
function serializeRoundedVectorProperty<T>(property: keyof T, value: Vector4, roundVector: VectorRounding, format: boolean, defaultValue: Vector4): string {
  const roundedValue = roundVector(value);
  const serializedValue = PROJECT_CONFIG.omitDefaultValues ? serializeOmittedVectorValue(roundedValue, defaultValue, format) : serializeVectorValue(roundedValue, format);
  return serializedValue ? `${property.toString()} ${serializedValue}` : "";
}

/**
 * Serializes every vector component.
 * @param vector - Rounded vector.
 * @param format - Whether to format numbers.
 * @returns Serialized vector.
 */
function serializeVectorValue(vector: Vector4, format: boolean): string {
  const lines = VECTOR_COMPONENTS.map(component => serializeVectorComponent(vector, component, format));
  return `{\n${lines.join("")}}`;
}

/**
 * Serializes the vector components that differ from the default.
 * @param vector - Rounded vector.
 * @param defaultValue - Default vector.
 * @param format - Whether to format numbers.
 * @returns Serialized vector, or an empty string when it equals the default.
 */
function serializeOmittedVectorValue(vector: Vector4, defaultValue: Vector4, format: boolean): string {
  let serializedValue = "";
  if (!areVectorsEqual(vector, defaultValue)) {
    const changedComponents = VECTOR_COMPONENTS.filter(component => vector[component] !== defaultValue[component]);
    const lines = changedComponents.map(component => serializeVectorComponent(vector, component, format));
    serializedValue = `{\n${lines.join("")}}`;
  }
  return serializedValue;
}

/**
 * Serializes one vector component as an indented line.
 * @param vector - Rounded vector.
 * @param component - Component key.
 * @param format - Whether to format numbers.
 * @returns Serialized line.
 */
function serializeVectorComponent(vector: Vector4, component: VectorComponent, format: boolean): string {
  const value = vector[component];
  const resolvedValue = format ? formattedNumber(value) : value;
  return `  ${component}: ${resolvedValue}\n`;
}
