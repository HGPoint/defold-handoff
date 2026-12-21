/**
 * Serializes game collections into Defold collection files.
 * @packageDocumentation
 */

import config from "config/config.json";
import { propertySerializer, serializeQuaternionProperty, serializeVector4Property } from "utilities/dataSerialization";
import { indentLines, processLines, wrapLinesInQuotes } from "utilities/defold";
import { isGameObjectLabelType, isGameObjectSpriteType } from "utilities/gameCollection";
import { areVectorsEqual, convertRotationToQuaternion, copyVector, isVector4, vector4 } from "utilities/math";
import { generateAtlasPath } from "utilities/path";
import { PROJECT_CONFIG } from "utilities/projectSettings";
import { encodeText, formattedNumber } from "utilities/text";

/**
 * Game object property order.
 */
const GAME_OBJECT_PROPERTY_ORDER: (keyof GameObjectData)[] = [
  "id",
  "children",
  "position",
  "rotation",
  "scale",
];

/**
 * Embedded component property order.
 */
const GAME_COMPONENT_PROPERTY_ORDER: (keyof GameObjectData)[] = [
  "id",
  "type",
  "position",
  "rotation",
  "scale",
];

/**
 * Component data property order.
 */
const GAME_COMPONENT_DATA_PROPERTY_ORDER: (keyof GameObjectData)[] = [
  "default_animation",
  "material",
  "blend_mode",
  "slice9",
  "size",
  "size_mode",
  "textures",
  "color",
  "outline",
  "shadow",
  "leading",
  "tracking",
  "pivot",
  "line_break",
  "text",
];

/**
 * Properties written into component data.
 */
const DATA_PROPERTIES = [
  "size",
  "text",
  "color",
  "outline",
  "shadow",
  "leading",
  "tracking",
  "image",
  "default_animation",
  "size_mode",
  "slice9",
  "pivot",
  "blend_mode",
  "material",
];

/**
 * Non-Defold game object properties.
 */
const GAME_OBJECT_TECHNICAL_PROPERTIES: PropertyKeyRegistry<GameObjectTechnicalData> = {
  exclude: true,
  skip: true,
  inferred: true,
  scale_factor: true,
  implied_game_object: true,
  arrange_depth: true,
  depth_axis: true,
  depth_layer: true,
  path: true,
  text_as_sprite: true,
  text_case: true,
  components: true,
  exportable_layer: true,
  exportable_layer_id: true,
  exportable_layer_name: true,
  figma_size: true,
  figma_position: true,
  figma_node_id: true,
  figma_node_type: true,
  figma_children: true,
};

/**
 * Properties never serialized.
 */
const EXCLUDED_PROPERTY_KEYS: string[] = Object.keys(GAME_OBJECT_TECHNICAL_PROPERTIES);

/**
 * Collection properties never serialized.
 */
const EXCLUDED_GAME_COLLECTION_PROPERTY_KEYS: (keyof GameCollectionDefoldData)[] = [
  "scale_along_z",
];

/**
 * Serializes the game collection data.
 * @param gameCollectionData - Game collection data to be serialized.
 * @returns Serialized game collection data.
 */
export async function serializeGameCollectionData(gameCollectionData: GameCollectionData): Promise<SerializedGameCollectionData> {
  const { name, filePath } = gameCollectionData;
  const collection = serializeGameCollectionDefoldData(gameCollectionData.collection);
  const gameObjects = gameCollectionData.gameObjects.reduce(gameObjectsSerializer, "");
  const data = `${`${collection}${gameObjects}`.trim()}\n`;
  const serializedData = {
    name,
    data,
    filePath,
  };
  return Promise.resolve(serializedData);
}

/**
 * Serializes collection properties.
 * @param gameCollectionData - Collection properties.
 * @returns Serialized properties.
 */
function serializeGameCollectionDefoldData(gameCollectionData: GameCollectionDefoldData): string {
  const properties = Object.entries(gameCollectionData) as [keyof GameCollectionDefoldData, GameCollectionDefoldData[keyof GameCollectionDefoldData]][];
  const data = properties.reduce((serializedProperties: string, property) => {
    if (shouldOmitGameCollectionProperty(property)) {
      return serializedProperties;
    }
    return propertySerializer(serializedProperties, property);
  }, "");
  return data;
}

/**
 * Checks whether a collection property is omitted.
 * @param property - Property and value.
 * @returns Whether to omit it.
 */
function shouldOmitGameCollectionProperty(property: [keyof GameCollectionDefoldData, GameCollectionDefoldData[keyof GameCollectionDefoldData]]) {
  const [key] = property;
  if (EXCLUDED_GAME_COLLECTION_PROPERTY_KEYS.includes(key)) {
    return true;
  }
  return false;
}

/**
 * Reducer that serializes game object data.
 * @param serializedData - Cumulative serialized game object data.
 * @param gameObjectData - Game object data to be serialized.
 * @returns Serialized game object data.
 */
function gameObjectsSerializer(serializedData: string, gameObjectData: GameObjectData): string {
  const baseProperties = filterBaseProperties(gameObjectData);
  const embeddedProperties = filterEmbeddedProperties(gameObjectData);
  const serializedBaseProperties = serializeBaseProperties(baseProperties);
  const serializedEmbeddedProperties = serializeEmbeddedProperties(embeddedProperties);
  const serializedGameObject = processGameObject(serializedBaseProperties, serializedEmbeddedProperties);
  return `${serializedData}${serializedGameObject}`;
}

/**
 * Combines a game object's base properties and components.
 * @param serializedBaseProperties - Serialized base properties.
 * @param serializedEmbeddedComponents - Serialized components.
 * @returns Processed serialized game object data.
 */
function processGameObject(serializedBaseProperties: string, serializedEmbeddedComponents: string): string {
  const serializedEmbeddedInstanceProperties = `${serializedBaseProperties}data: ${wrapLinesInQuotes(serializedEmbeddedComponents)}`;
  const serializedEmbeddedInstance = `embedded_instances {\n${indentLines(serializedEmbeddedInstanceProperties)}\n}\n`;
  return serializedEmbeddedInstance;
}

/**
 * Filters base properties from game object data.
 * @param gameObjectData - Game object data to be filtered.
 * @returns Filtered base properties.
 */
function filterBaseProperties(gameObjectData: GameObjectData): Partial<Record<keyof GameObjectData, GameObjectData[keyof GameObjectData]>> {
  const gameObjectProperties = Object.entries(gameObjectData) as [keyof GameObjectData, GameObjectData[keyof GameObjectData]][];
  return gameObjectProperties.reduce(basePropertiesFilter, {});
}

/**
 * Reducer that filters base properties from game object data.
 * @param baseProperties - Cumulative base properties.
 * @param property - Property to be filtered.
 * @returns Base properties.
 */
function basePropertiesFilter(baseProperties: Partial<Record<keyof GameObjectData, GameObjectData[keyof GameObjectData]>>, [key, value]: [keyof GameObjectData, GameObjectData[keyof GameObjectData]]) {
  if (isBaseProperty(key)) {
    return baseProperties;
  }
  baseProperties[key] = value;
  return baseProperties;
}

/**
 * Filters data properties from game object data.
 * @param gameObjectData - Game object data to be filtered.
 * @returns Filtered data properties.
 */
function filterDataProperties(gameObjectData: GameObjectData): Partial<Record<keyof GameObjectData, GameObjectData[keyof GameObjectData]>> {
  const gameObjectProperties = Object.entries(gameObjectData) as [keyof GameObjectData, GameObjectData[keyof GameObjectData]][];
  return gameObjectProperties.reduce(dataPropertiesFilter, {});
}

/**
 * Reducer that filters data properties from game object data.
 * @param dataProperties - Cumulative data properties.
 * @param property - Property to be filtered.
 * @returns Data properties.
 */
function dataPropertiesFilter(dataProperties: Partial<Record<keyof GameObjectData, GameObjectData[keyof GameObjectData]>>, [key, value]: [keyof GameObjectData, GameObjectData[keyof GameObjectData]]) {
  if (isComponentProperty(key)) {
    return dataProperties;
  }
  dataProperties[key] = value;
  return dataProperties;
}

/**
 * Filters embedded properties from game object data.
 * @param gameObjectData - Game object data to be filtered.
 * @returns Filtered embedded properties.
 */
function filterEmbeddedProperties(gameObjectData: GameObjectData) {
  if (gameObjectData.components) {
    return gameObjectData.components.reduce(embeddedPropertiesFilter, []);
  }
  return [];
}

/**
 * Reducer that filters embedded properties from game object data.
 * @param embeddedProperties - Cumulative embedded properties.
 * @param embeddedComponent - Embedded component to be filtered.
 * @returns Embedded properties.
 */
function embeddedPropertiesFilter(embeddedProperties: { base: Partial<Record<keyof GameObjectData, GameObjectData[keyof GameObjectData]>>, data: Partial<Record<keyof GameObjectData, GameObjectData[keyof GameObjectData]>> }[], embeddedComponent: GameObjectData) {
  const base = filterBaseProperties(embeddedComponent);
  const data = filterDataProperties(embeddedComponent);
  embeddedProperties.push({ base, data });
  return embeddedProperties;
}

/**
 * Serializes game object base properties.
 * @param baseProperties - Game object base properties to be serialized.
 * @returns Serialized game object base properties.
 */
function serializeBaseProperties(baseProperties: Partial<Record<keyof GameObjectData, GameObjectData[keyof GameObjectData]>>) {
  const completeKeys = Object.keys(baseProperties) as (keyof GameObjectData)[];
  completeKeys.sort(orderGameObjectProperties);
  return completeKeys.reduce((serializedProperties: string, key: keyof GameObjectData) => {
    const value = baseProperties[key];
    const property = [key, value] as [keyof GameObjectData, GameObjectData[keyof GameObjectData]];
    if (shouldOmitGameObjectProperty(property)) {
      return serializedProperties;
    } else if (isPropertyChildren(key, value)) {
      const serializedChildren = serializeChildrenProperty(value);
      return `${serializedProperties}${serializedChildren}`;
    } else if (isPropertyScale(key, value)) {
      const serializedScale = serializeScale3Property(value);
      return `${serializedProperties}${serializedScale}`;
    } else if (isPropertyPosition(key, value)) {
      const serializedPosition = serializePositionProperty(value);
      return `${serializedProperties}${serializedPosition}`;
    } else if (isPropertyRotation(key, value)) {
      const serializedRotation = serializeRotationProperty(value);
      return `${serializedProperties}${serializedRotation}`;
    }
    return propertySerializer<GameObjectData>(serializedProperties, property);
  }, "");
}

/**
 * Checks whether a game object property is omitted.
 * @param property - Property and value.
 * @returns Whether to omit it.
 */
function shouldOmitGameObjectProperty(property: [keyof GameObjectData, GameObjectData[keyof GameObjectData]]) {
  const [key] = property;
  if (isPropertyKeyType(key)) {
    return true;
  }
  if (PROJECT_CONFIG.omitDefaultValues) {
    return isGameObjectPropertyDefaultValue(property);
  }
  return false;
}

/**
 * Checks whether a game object property has its default value.
 * @param property - Property and value.
 * @returns Whether it is the default.
 */
function isGameObjectPropertyDefaultValue(property: [keyof GameObjectData, GameObjectData[keyof GameObjectData]]) {
  const [key, value] = property;
  if (isPropertyScale(key, value)) {
    return value.x === 1 && value.y === 1 && value.z === 1;
  }
  if (isPropertyPosition(key, value)) {
    return value.x === 0 && value.y === 0 && value.z === 0;
  }
  if (isPropertyRotation(key, value)) {
    return areVectorsEqual(value, { x: 0, y: 0, z: 0, w: 0 });
  }
}

/**
 * Serializes component properties in order.
 * @param componentProperties - Component properties.
 * @param sorter - Property order.
 * @returns Serialized game object component properties.
 */
function serializeComponentProperties(componentProperties: Partial<Record<keyof GameObjectData, GameObjectData[keyof GameObjectData]>>, sorter: (key1: keyof GameObjectData, key2: keyof GameObjectData) => number) {
  const completeKeys = Object.keys(componentProperties) as (keyof GameObjectData)[];
  completeKeys.sort(sorter);
  return completeKeys.reduce((serializedProperties: string, key: keyof GameObjectData) => {
    const value = componentProperties[key];
    const property = [key, value] as [keyof GameObjectData, GameObjectData[keyof GameObjectData]];
    if (isPropertyType(key, value)) {
      if (isGameObjectSpriteType(value)) {
        const serializedSpriteType = serializeSpriteTypeProperty();
        return `${serializedProperties}${serializedSpriteType}`;
      } else if (isGameObjectLabelType(value)) {
        const serializedLabelType = serializeLabelTypeProperty();
        return `${serializedProperties}${serializedLabelType}\n`;
      }
      return serializedProperties;
    } else {
      if (shouldOmitComponentProperty(property)) {
        return serializedProperties;
      } else if (isPropertyScale(key, value)) {
        const serializedScale = serializeScaleProperty(value);
        return `${serializedProperties}${serializedScale}`;
      } else if (isPropertyPosition(key, value)) {
        const serializedPosition = serializePositionProperty(value);
        return `${serializedProperties}${serializedPosition}`;
      } else if (isPropertyRotation(key, value)) {
        const serializedRotation = serializeRotationProperty(value);
        return `${serializedProperties}${serializedRotation}`;
      } else if (isPropertyImage(key, value)) {
        const serializedImage = serializeImageProperty(value);
        return `${serializedProperties}${serializedImage}`;
      } else if (isPropertyMaterial(key, value)) {
        const serializedMaterial = serializeMaterialProperty();
        return `${serializedProperties}${serializedMaterial}`;
      } else if (isPropertyTextLeading(key, value)) {
        const serializedMaterial = serializeTextLeadingProperty(value);
        return `${serializedProperties}${serializedMaterial}`;
      } else if (isPropertyTextTracking(key, value)) {
        const serializedMaterial = serializeTextTrackingProperty(value);
        return `${serializedProperties}${serializedMaterial}`;
      } else if (isPropertyColor(key, value)) {
        const serializedColor = serializeColorProperty(value);
        return `${serializedProperties}${serializedColor}`;
      } else if (isPropertyOutline(key, value)) {
        const serializedColor = serializeOutlineProperty(value);
        return `${serializedProperties}${serializedColor}`;
      } else if (isPropertyShadow(key, value)) {
        const serializedColor = serializeShadowProperty(value);
        return `${serializedProperties}${serializedColor}`;
      } else if (isPropertyText(key, value)) {
        const serializedText = serializeTextProperty(value);
        return `${serializedProperties}${serializedText}`;
      }
      return propertySerializer<GameObjectData>(serializedProperties, [key, value]);
    }
  }, "");
}

/**
 * Checks whether a component property is omitted.
 * @param property - Property and value.
 * @returns Whether to omit it.
 */
function shouldOmitComponentProperty(property: [keyof GameObjectData, GameObjectData[keyof GameObjectData]]) {
  if (PROJECT_CONFIG.omitDefaultValues) {
    return isComponentPropertyDefaultValue(property);
  }
  return false;
}

/**
 * Checks whether a component property has its default value.
 * @param property - Property and value.
 * @returns Whether it is the default.
 */
function isComponentPropertyDefaultValue(property: [keyof GameObjectData, GameObjectData[keyof GameObjectData]]) {
  const [key, value] = property;
  if (isPropertyScale(key, value)) {
    return value.x === 1 && value.y === 1 && value.z === 1;
  }
  if (isPropertyPosition(key, value)) {
    return value.x === 0 && value.y === 0 && value.z === 0;
  }
  if (isPropertyRotation(key, value)) {
    return areVectorsEqual(value, { x: 0, y: 0, z: 0, w: 0 });
  }
  if (isPropertySize(key, value)) {
    return value.x === 0 && value.y === 0;
  }
  if (isPropertySizeMode(key, value)) {
    return value === config.gameObjectDefaultValues.size_mode;
  }
  if (isPropertySlice9(key, value)) {
    return areVectorsEqual(value, { x: 0, y: 0, z: 0, w: 0 });
  }
  if (isPropertyImage(key, value)) {
    return value === "";
  }
  if (isPropertyBlendMode(key, value)) {
    return value === config.gameObjectDefaultValues.blend_mode;
  }
  if (isPropertyTextLeading(key, value)) {
    return value === 1;
  }
  if (isPropertyTextTracking(key, value)) {
    return value === 0;
  }
  if (isPropertyPivot(key, value)) {
    return value === config.gameObjectDefaultValues.pivot;
  }
}

/**
 * Serializes game object embedded properties.
 * @param embeddedProperties - Game object embedded properties to be serialized.
 * @returns Serialized game object embedded properties.
 */
function serializeEmbeddedProperties(embeddedProperties: { base: Partial<Record<keyof GameObjectData, GameObjectData[keyof GameObjectData]>>, data: Partial<Record<keyof GameObjectData, GameObjectData[keyof GameObjectData]>> }[]) {
  if (embeddedProperties && embeddedProperties.length) {
    const serializedEmbeddedPropertySets = embeddedProperties.map((embeddedComponentProperties) => {
      const serializedBaseEmbeddedProperties = serializeComponentProperties(embeddedComponentProperties.base, orderComponentProperties);
      let serializedDataEmbeddedProperties = serializeComponentProperties(embeddedComponentProperties.data, orderComponentDataProperties);
      if (embeddedComponentProperties.base.type && isPropertyType("type", embeddedComponentProperties.base.type) && isGameObjectLabelType(embeddedComponentProperties.base.type)) {
        serializedDataEmbeddedProperties += `\nfont: "/builtins/fonts/default.font"\nmaterial: "/builtins/fonts/label-df.material"`;
      }
      const processedBaseEmbeddedProperties = processLines(serializedBaseEmbeddedProperties);
      const processedDataEmbeddedProperties = processLines(serializedDataEmbeddedProperties, 2);
      return embeddedComponentSerializer(processedBaseEmbeddedProperties, processedDataEmbeddedProperties);
    });
    return serializedEmbeddedPropertySets.join("\\n\n");
  }
  return "";
}

/**
 * Wraps component properties as an embedded component.
 * @param serializedEmbeddedBaseProperties - Serialized base properties.
 * @param serializedEmbeddedDataProperties - Serialized data properties.
 * @returns Serialized game object embedded component properties.
 */
function embeddedComponentSerializer(serializedEmbeddedBaseProperties: string, serializedEmbeddedDataProperties: string): string {
  const serializedEmbeddedComponentProperties = `${serializedEmbeddedBaseProperties}\ndata: \\"\n${serializedEmbeddedDataProperties}\n\\"`;
  const serializedEmbeddedComponent = `embedded_components {\\n\n${indentLines(serializedEmbeddedComponentProperties)}\n}\\n`;
  return serializedEmbeddedComponent;
}

/**
 * Checks whether the property key is type.
 * @param property - Property key to be checked.
 * @returns Whether the property key is type.
 */
function isPropertyKeyType(property: keyof GameObjectData) {
  return property === "type";
}

/**
 * Checks whether the property is type.
 * @param property - Property to be checked.
 * @param value - Value of the property to be checked.
 * @returns Whether the property is type.
 */
function isPropertyType(property: keyof GameObjectData, value: GameObjectData[keyof GameObjectData]): value is GameObjectType {
  return property === "type" && (value === "TYPE_SPRITE" || value === "TYPE_LABEL" || value === "TYPE_EMPTY");
}

/**
 * Checks whether the property is scale.
 * @param property - Property to be checked.
 * @param value - Value of the property to be checked.
 * @returns Whether the property is scale.
 */
function isPropertyScale(property: keyof GameObjectData, value: GameObjectData[keyof GameObjectData]): value is Vector4 {
  return property === "scale" && isVector4(value);
}

/**
 * Checks whether the property is position.
 * @param property - Property to be checked.
 * @param value - Value of the property to be checked.
 * @returns Whether the property is position.
 */
function isPropertyPosition(property: keyof GameObjectData, value: GameObjectData[keyof GameObjectData]): value is Vector4 {
  return property === "position" && isVector4(value);
}

/**
 * Checks whether a property is the rotation.
 * @param property - Property key.
 * @param value - Value.
 * @returns Whether it is the rotation.
 */
function isPropertyRotation(property: keyof GameObjectData, value: GameObjectData[keyof GameObjectData]): value is Vector4 {
  return property === "rotation" && isVector4(value);
}

/**
 * Checks whether the property is image.
 * @param property - Property to be checked.
 * @param value - Value of the property to be checked.
 * @returns Whether the property is image.
 */
function isPropertyImage(property: keyof GameObjectData, value: GameObjectData[keyof GameObjectData]): value is string {
  return property === "image" && typeof value === "string";
}

/**
 * Checks whether the property is material.
 * @param property - Property to be checked.
 * @param value - Value of the property to be checked.
 * @returns Whether the property is material.
 */
function isPropertyMaterial(property: keyof GameObjectData, value: GameObjectData[keyof GameObjectData]): value is string {
  return property === "material" && typeof value === "string";
}

/**
 * Checks whether the property is text leading.
 * @param property - Property to be checked.
 * @param value - Value of the property to be checked.
 * @returns Whether the property is text leading.
 */
function isPropertyTextLeading(property: keyof GameObjectData, value: GameObjectData[keyof GameObjectData]): value is number {
  return property === "leading" && typeof value === "number";
}

/**
 * Checks whether the property is text tracking.
 * @param property - Property to be checked.
 * @param value - Value of the property to be checked.
 * @returns Whether the property is text tracking.
 */
function isPropertyTextTracking(property: keyof GameObjectData, value: GameObjectData[keyof GameObjectData]): value is number {
  return property === "tracking" && typeof value === "number";
}

/**
 * Checks whether a property is the size.
 * @param property - Property key.
 * @param value - Value.
 * @returns Whether it is the size.
 */
function isPropertySize(property: keyof GameObjectData, value: GameObjectData[keyof GameObjectData]): value is Vector4 {
  return property === "size" && isVector4(value);
}

/**
 * Checks whether a property is the size mode.
 * @param property - Property key.
 * @param value - Value.
 * @returns Whether it is the size mode.
 */
function isPropertySizeMode(property: keyof GameObjectData, value: GameObjectData[keyof GameObjectData]): value is SizeMode {
  return property === "size_mode" && (value === "SIZE_MODE_AUTO" || value === "SIZE_MODE_MANUAL");
}

/**
 * Checks whether a property is slice 9.
 * @param property - Property key.
 * @param value - Value.
 * @returns Whether it is slice 9.
 */
function isPropertySlice9(property: keyof GameObjectData, value: GameObjectData[keyof GameObjectData]): value is Vector4 {
  return property === "slice9" && isVector4(value);
}

/**
 * Checks whether a property is the blend mode.
 * @param property - Property key.
 * @param value - Value.
 * @returns Whether it is the blend mode.
 */
function isPropertyBlendMode(property: keyof GameObjectData, value: GameObjectData[keyof GameObjectData]): value is BlendingMode {
  return property === "blend_mode" && (value === "BLEND_MODE_ALPHA" || value === "BLEND_MODE_ADD" || value === "BLEND_MODE_MULTIPLY" || value === "BLEND_MODE_SCREEN" || value === "BLEND_MODE_DISABLED");
}

/**
 * Checks whether a property is the pivot.
 * @param property - Property key.
 * @param value - Value.
 * @returns Whether it is the pivot.
 */
function isPropertyPivot(property: keyof GameObjectData, value: GameObjectData[keyof GameObjectData]): value is Pivot {
  return property === "pivot" && (value === "PIVOT_CENTER" || value === "PIVOT_N" || value === "PIVOT_NE" || value === "PIVOT_E" || value === "PIVOT_SE" || value === "PIVOT_S" || value === "PIVOT_SW" || value === "PIVOT_W" || value === "PIVOT_NW");
}

/**
 * Checks whether a property is the color.
 * @param property - Property key.
 * @param value - Value.
 * @returns Whether it is the color.
 */
function isPropertyColor(property: keyof GameObjectData, value: GameObjectData[keyof GameObjectData]): value is Vector4 {
  return property === "color" && isVector4(value);
}

/**
 * Checks whether a property is the outline.
 * @param property - Property key.
 * @param value - Value.
 * @returns Whether it is the outline.
 */
function isPropertyOutline(property: keyof GameObjectData, value: GameObjectData[keyof GameObjectData]): value is Vector4 {
  return property === "outline" && isVector4(value);
}

/**
 * Checks whether a property is the shadow.
 * @param property - Property key.
 * @param value - Value.
 * @returns Whether it is the shadow.
 */
function isPropertyShadow(property: keyof GameObjectData, value: GameObjectData[keyof GameObjectData]): value is Vector4 {
  return property === "shadow" && isVector4(value);
}

/**
 * Checks whether a property is the label text.
 * @param property - Property key.
 * @param value - Value.
 * @returns Whether it is the label text.
 */
function isPropertyText(property: keyof GameObjectData, value: GameObjectData[keyof GameObjectData]): value is string {
  return property === "text" && typeof value === "string";
}

/**
 * Checks whether the property is children.
 * @param property - Property to be checked.
 * @param value - Value of the property to be checked.
 * @returns Whether the property is children.
 */
function isPropertyChildren(property: keyof GameObjectData, value: GameObjectData[keyof GameObjectData]): value is string[] {
  return property === "children" && Array.isArray(value);
}

/**
 * Checks whether the property is a base property.
 * @param property - Property to be checked.
 * @returns Whether the property is a base property.
 */
function isBaseProperty(property: keyof GameObjectData) {
  return EXCLUDED_PROPERTY_KEYS.includes(property) || DATA_PROPERTIES.includes(property);
}

/**
 * Checks whether the property is a component property.
 * @param property - Property to be checked.
 * @returns Whether the property is a component property.
 */
function isComponentProperty(property: keyof GameObjectData) {
  return EXCLUDED_PROPERTY_KEYS.includes(property) || !DATA_PROPERTIES.includes(property);
}

/**
 * Serializes the sprite type property.
 * @returns Serialized sprite type property.
 */
function serializeSpriteTypeProperty(): string {
  return `type: "sprite"\n`;
}

/**
 * Serializes the label type property.
 * @returns Serialized label type property.
 */
function serializeLabelTypeProperty(): string {
  return `type: "label"\n`;
}

/**
 * Serializes a scale3 property.
 * @param scale3 - Scale.
 * @returns Serialized property.
 */
function serializeScale3Property(scale3: Vector4): string {
  const serializableScale3 = copyVector(scale3);
  serializableScale3.w = 0;
  const serializedScale3 = serializeVector4Property<GameObjectData>("scale3", serializableScale3, true, vector4(1, 1, 1, 0));
  if (serializedScale3) {
    return `${serializedScale3}\n`;
  }
  return "";
}

/**
 * Serializes a scale property.
 * @param scale - Scale.
 * @returns Serialized property.
 */
function serializeScaleProperty(scale: Vector4): string {
  const serializableScale = copyVector(scale);
  serializableScale.w = 0;
  const serializedScale = serializeVector4Property<GameObjectData>("scale", serializableScale, true, vector4(1, 1, 1, 0));
  if (serializedScale) {
    return `${serializedScale}\n`;
  }
  return "";
}

/**
 * Serializes a position property.
 * @param position - Position.
 * @returns Serialized property.
 */
function serializePositionProperty(position: Vector4): string {
  const serializablePosition = copyVector(position);
  serializablePosition.w = 0;
  const serializedPosition = serializeVector4Property<GameObjectData>("position", serializablePosition, true, vector4(0));
  if (serializedPosition) {
    return `${serializedPosition}\n`;
  }
  return "";
}

/**
 * Serializes a rotation as a quaternion.
 * @param rotation - Rotation in degrees.
 * @returns Serialized property, or empty if default.
 */
function serializeRotationProperty(rotation: Vector4): string {
  const serializableRotation = convertRotationToQuaternion(rotation.z);
  const serializedRotation = serializeQuaternionProperty<GameObjectData>("rotation", serializableRotation, true, vector4(0));
  if (serializedRotation) {
    return `${serializedRotation}\n`;
  }
  return "";
}

/**
 * Serializes a color.
 * @param color - Color.
 * @returns Serialized property, or empty if default.
 */
function serializeColorProperty(color: Vector4): string {
  const serializedColor = serializeVector4Property<GameObjectData>("color", color, true, vector4(1));
  if (serializedColor) {
    return `${serializedColor}\n`;
  }
  return "";
}

/**
 * Serializes an outline color.
 * @param outline - Outline color.
 * @returns Serialized property, or empty if default.
 */
function serializeOutlineProperty(outline: Vector4): string {
  const serializedOutline = serializeVector4Property<GameObjectData>("outline", outline, true, vector4(0, 0, 0, 1));
  if (serializedOutline) {
    return `${serializedOutline}\n`;
  }
  return "";
}

/**
 * Serializes a shadow color.
 * @param shadow - Shadow color.
 * @returns Serialized property, or empty if default.
 */
function serializeShadowProperty(shadow: Vector4): string {
  const serializedShadow = serializeVector4Property<GameObjectData>("shadow", shadow, true, vector4(0, 0, 0, 1));
  if (serializedShadow) {
    return `${serializedShadow}\n`;
  }
  return "";
}

/**
 * Serializes the image property.
 * @param value - Value of the image property.
 * @returns Serialized image property.
 */
function serializeImageProperty(value: string): string {
  const atlasPath = generateAtlasPath(value);
  return `textures {\n  sampler: "texture_sampler"\n  texture: "${atlasPath}"\n}\n`;
}

/**
 * Serializes the material property.
 * @returns Serialized material property, which is always an empty string.
 */
function serializeMaterialProperty(): string {
  return "";
}

/**
 * Serializes the text leading property.
 * @param value - Value of the text leading property.
 * @returns Serialized text leading property.
 */
function serializeTextLeadingProperty(value: number): string {
  const formattedValue = formattedNumber(value);
  return `leading: ${formattedValue}\n`;
}

/**
 * Serializes the text tracking property.
 * @param value - Value of the text tracking property.
 * @returns Serialized text tracking property.
 */
function serializeTextTrackingProperty(value: number): string {
  const formattedValue = formattedNumber(value);
  return `tracking: ${formattedValue}\n`;
}

/**
 * Serializes the label text, escaped and with its line breaks kept.
 * @param text - Label text.
 * @returns Serialized label text.
 */
function serializeTextProperty(text: string): string {
  const encodedText = encodeText(text);
  return propertySerializer<GameObjectData>("", [ "text", encodedText ]);
}

/**
 * Serializes the children property.
 * @param children - Value of the children property.
 * @returns Serialized children property.
 */
function serializeChildrenProperty(children: string[]): string {
  return children.map((child) => `children: "${child}"\n`).join("");
}

/**
 * Sorts game object properties.
 * @param key1 - First key.
 * @param key2 - Second key.
 * @returns Sort order.
 */
function orderGameObjectProperties(key1: keyof GameObjectData, key2: keyof GameObjectData) {
  return orderProperties(key1, key2, GAME_OBJECT_PROPERTY_ORDER);
}

/**
 * Sorts component properties.
 * @param key1 - First key.
 * @param key2 - Second key.
 * @returns Sort order.
 */
function orderComponentProperties(key1: keyof GameObjectData, key2: keyof GameObjectData) {
  return orderProperties(key1, key2, GAME_COMPONENT_PROPERTY_ORDER);
}

/**
 * Sorts component data properties.
 * @param key1 - First key.
 * @param key2 - Second key.
 * @returns Sort order.
 */
function orderComponentDataProperties(key1: keyof GameObjectData, key2: keyof GameObjectData) {
  return orderProperties(key1, key2, GAME_COMPONENT_DATA_PROPERTY_ORDER);
}

/**
 * Sorts property keys by a given order; unlisted keys go last.
 * @param key1 - First key.
 * @param key2 - Second key.
 * @param order - Key order.
 * @returns Sort order.
 */
function orderProperties(key1: keyof GameObjectData, key2: keyof GameObjectData, order: (keyof GameObjectData)[]) {
  const index1 = order.indexOf(key1);
  const index2 = order.indexOf(key2);
  if (index1 === -1 && index2 === -1) {
    return 0;
  }
  if (index1 === -1) {
    return 1;
  }
  if (index2 == -1) {
    return -1;
  }
  return index1 - index2;
}
