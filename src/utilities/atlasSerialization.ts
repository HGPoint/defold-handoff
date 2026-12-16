/**
 * Serializes atlases into Defold atlas files.
 * @packageDocumentation
 */

import { propertySerializer, serializeProperty } from "utilities/dataSerialization";
import { indentLines } from "utilities/defold";
import { generateImageAssetsPath, generateSpritePath, resolveSpriteExtension } from "utilities/path";
import { PROJECT_CONFIG } from "utilities/projectSettings";

/**
 * Serializes an atlas into a Defold atlas file.
 * @param atlasData - Atlas to serialize.
 * @returns Atlas file with images.
 */
export async function serializeAtlasData(atlasData: AtlasData): Promise<SerializedAtlasData> {
  const { name, images } = atlasData;
  const atlas = serializeAtlasDefoldData(atlasData.atlas);
  const sprites = serializeAtlasImageData(images);
  const data = `${`${sprites}${atlas}`.trim()}\n`;
  const serializedData = {
    name,
    data,
    images,
  };
  return Promise.resolve(serializedData);
}

/**
 * Serializes atlas properties.
 * @param atlasData - Atlas properties.
 * @returns Serialized properties.
 */
function serializeAtlasDefoldData(atlasData: AtlasDefoldData) {
  const properties = Object.entries(atlasData) as [keyof AtlasDefoldData, AtlasDefoldData[keyof AtlasDefoldData]][];
  const data = properties.reduce((serializedProperties: string, property) => {
    if (shouldExcludeAtlasProperty(property)) {
      return serializedProperties;
    }
    return propertySerializer(serializedProperties, property, false);
  }, "");
  return data;
}

/**
 * Checks whether an atlas property is omitted as a default.
 * @param property - Property and value.
 * @returns Whether to omit it.
 */
function shouldExcludeAtlasProperty([property, value]: [keyof AtlasDefoldData, AtlasDefoldData[keyof AtlasDefoldData]]) {
if (PROJECT_CONFIG.omitDefaultValues) {
  return isAtlasPropertyDefaultValue(property, value);
  }
  return false;
}

/**
 * Checks whether an atlas property has its default value.
 * @param property - Property key.
 * @param value - Property value.
 * @returns Whether it is the default.
 */
function isAtlasPropertyDefaultValue(property: keyof AtlasDefoldData, value: AtlasDefoldData[keyof AtlasDefoldData]) {
  if (typeof value === "string") {
    return value === "";
  }
  if (typeof value === "number") {
    if (property === "extrude_borders" || property == "margin" || property == "inner_padding" || property == "max_page_width" || property == "max_page_height") {
      return value === 0;
    }
  }
  return false;
}

/**
 * Serializes atlas image entries.
 * @param images - Sprites.
 * @returns Serialized entries.
 */
function serializeAtlasImageData(images: SpriteData[]): string {
  return images.reduce(imageDataSerializer, "");
}

/**
 * Appends a serialized atlas image entry.
 * @param data - Serialized entries so far.
 * @param spriteData - Sprite.
 * @returns Serialized entries.
 */
function imageDataSerializer(data: string, { name, format, directory, sprite }: SpriteData) {
  const atlasImageAssetsPath = generateImageAssetsPath(directory);
  const extension = resolveSpriteExtension(format);
  const imagePath = generateSpritePath(atlasImageAssetsPath, name, extension);
  const image = serializeProperty("image", imagePath);
  const imageProperties = serializeAtlasSpriteProperties(sprite);
  return `${data}images {\n${indentLines(`${image}\n${imageProperties}`)}\n}\n`;
}

/**
 * Serializes atlas image properties.
 * @param sprite - Image properties.
 * @returns Serialized properties.
 */
function serializeAtlasSpriteProperties(sprite: SpriteDefoldData) {
  const properties = Object.entries(sprite) as [keyof SpriteDefoldData, SpriteDefoldData[keyof SpriteDefoldData]][];
  return properties.reduce((serializedProperties: string, property) => {
    if (shouldExcludeAtlasSpriteProperty(property)) {
      return serializedProperties;
    }
    return propertySerializer(serializedProperties, property);
  }, "");
}

/**
 * Checks whether an image property is omitted as a default.
 * @param property - Property and value.
 * @returns Whether to omit it.
 */
function shouldExcludeAtlasSpriteProperty([property, value]: [keyof SpriteDefoldData, SpriteDefoldData[keyof SpriteDefoldData]]) {
  if (PROJECT_CONFIG.omitDefaultValues) {
    return isAtlasSpritePropertyDefaultValue(property, value);
  }
  return false;
}

/**
 * Checks whether an image property has its default value.
 * @param property - Property key.
 * @param value - Property value.
 * @returns Whether it is the default.
 */
function isAtlasSpritePropertyDefaultValue(property: keyof SpriteDefoldData, value: SpriteDefoldData[keyof SpriteDefoldData]) {
  if (property === "sprite_trim_mode") {
    return value === "SPRITE_TRIM_MODE_OFF";
  }
  return false;
}
