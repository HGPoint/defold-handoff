/**
 * Handles GUI-related data serialization.
 * @packageDocumentation
 */

import { PROJECT_CONFIG } from "handoff/project";
import { propertySerializer, serializeProperty, serializeVector4Property } from "utilities/dataSerialization";
import { indentLines } from "utilities/defold";
import { isGUIReplacedBySpine, isGUIReplacedByTemplate, isGUITemplateType } from "utilities/gui";
import { areVectorsEqual, isVector4, vector4 } from "utilities/math";
import { generateTemplatePath, toResourcePath } from "utilities/path";
import { extractScheme } from "utilities/scheme";
import { resolveTextForm } from "utilities/text";

const GUI_NODE_PROPERTY_ORDER: (keyof GUINodeData)[] = [
  "position",
  "rotation",
  "scale",
  "size",
  "color",
  "type",
  "blend_mode",
  "text",
  "font",
  "texture",
  "id",
  "parent",
  "xanchor",
  "yanchor",
  "pivot",
  "outline",
  "shadow",
  "adjust_mode",
  "line_break",
  "layer",
  "inherit_alpha",
  "outline_alpha",
  "shadow_alpha",
  "text_leading",
  "text_tracking",
  "slice9",
  "clipping_mode",
  "clipping_visible",
  "clipping_inverted",
  "alpha",
  "enabled",
  "visible",
];

/**
 * Technical (non-Defold) GUI node properties. The registry type makes the compiler require every technical key,
 * so new plugin settings or export metadata can never leak into the serialized .gui file.
 * @constant
 */
const GUI_NODE_TECHNICAL_PROPERTIES: PropertyKeyRegistry<GUINodeTechnicalData> = {
  exclude: true,
  screen: true,
  skip: true,
  fixed: true,
  cloneable: true,
  inferred: true,
  export_variants: true,
  scale_factor: true,
  path: true,
  template: true,
  template_path: true,
  template_name: true,
  script: true,
  script_path: true,
  script_name: true,
  wrapper: true,
  wrapper_padding: true,
  replace_template: true,
  replace_template_name: true,
  replace_template_path: true,
  replace_spine: true,
  replace_spine_name: true,
  replace_spine_path: true,
  replace_spine_default_animation: true,
  replace_spine_skin: true,
  text_as_sprite: true,
  text_case: true,
  texture_size: true,
  children: true,
  exportable_layer: true,
  exportable_layer_id: true,
  exportable_layer_name: true,
  figma_size: true,
  figma_position: true,
  figma_node_id: true,
  figma_node_type: true,
};

/**
 * An array containing keys of properties to be excluded during serialization.
 * @constant
 */
const EXCLUDED_PROPERTY_KEYS = Object.keys(GUI_NODE_TECHNICAL_PROPERTIES) as (keyof GUINodeData)[];

/**
 * An array containing keys of properties to be excluded during template serialization.
 * @constant
 */
const EXCLUDED_TEMPLATE_PROPERTY_KEYS: (keyof GUINodeData)[] = [
  "size",
  "color",
  "visible",
  "text",
  "font",
  "outline",
  "shadow",
  "texture",
  "size_mode",
  "slice9",
  "material",
  "xanchor",
  "yanchor",
  "pivot",
  "adjust_mode",
  "clipping_mode",
  "clipping_visible",
  "clipping_inverted",
  "blend_mode",
  "custom_type",
  ...EXCLUDED_PROPERTY_KEYS,
];

/**
 * Box and text properties a Spine GUI node does not have in Defold.
 * Size is kept on purpose: Spine GUI nodes with zero size are not rendered in bundled builds.
 * @constant
 */
const EXCLUDED_SPINE_PROPERTY_KEYS: (keyof GUINodeData)[] = [
  "texture",
  "slice9",
  "text",
  "font",
  "outline",
  "outline_alpha",
  "shadow",
  "shadow_alpha",
  "line_break",
  "text_leading",
  "text_tracking",
  "pivot",
  "clipping_mode",
  "clipping_visible",
  "clipping_inverted",
];

/**
 * Serializes the GUI node data as a scheme.
 * @param guiData - GUI node data to be serialized.
 * @returns The serialized GUI node data as a scheme.
 */
export function serializeGUISchemeData(guiData: GUIData): Promise<SerializedGUISchemeData> {
  const { name } = guiData;
  const data = extractScheme(guiData.nodes);
  const serializedData = {
    name,
    data,
  };
  return Promise.resolve(serializedData);
}

/**
 * Serializes the GUI node data.
 * @param guiData - GUI node data to be serialized.
 * @returns The serialized GUI node data.
 */
export async function serializeGUIData(guiData: GUIData): Promise<SerializedGUIData> {
  const { name, asTemplate, filePath } = guiData;
  const gui = serializeGUIDefoldData(guiData.gui);
  const nodes = guiData.nodes.reduce(guiNodeSerializer, "");
  const textures = serializeGUITextureData(guiData.textures);
  const fonts = serializeGUIFontsData(guiData.fonts);
  const layers = serializeGUILayersData(guiData.layers);
  const spines = serializeGUISpineData(guiData.spines);
  const data = `${`${gui.replace("<data>\n", `${fonts}${textures}${nodes}${layers}`)}${spines}`.trim()}\n`;
  const templateData = serializeTemplateData(guiData, asTemplate);
  const serializedData = {
    name,
    data,
    filePath,
    ...templateData
  };
  return Promise.resolve(serializedData);
}

function serializeGUIDefoldData(guiData: GUIDefoldData): string {
  const properties = Object.entries(guiData) as [keyof GUIDefoldData, GUIDefoldData[keyof GUIDefoldData]][];
  const data = properties.reduce((serializedProperties: string, property) => {
    if (shouldOmitGUIProperty(property)) {
      return serializedProperties;
    }
    if (!serializedProperties) {
      serializedProperties += `<data>\n`;
    }
    const [ key, value ] = property;
    if (key === "script") {
      if (value) {
        const serializedScriptProperty = propertySerializer("", property, false);
        serializedProperties = serializedScriptProperty + serializedProperties;
      }
      return serializedProperties;
    }
    return propertySerializer(serializedProperties, property, false);
  }, "");
  return data;
}

function shouldOmitGUIProperty<GUIDefoldData>(property: [keyof GUIDefoldData, GUIDefoldData[keyof GUIDefoldData]]): boolean {
  if (PROJECT_CONFIG.omitDefaultValues) {
    return isGUIPropertyDefaultValue(property);
  }
  return false;
}

function isGUIPropertyDefaultValue<GUIDefoldData>([key, value]: [keyof GUIDefoldData, GUIDefoldData[keyof GUIDefoldData]]): boolean {
  if (isVector4(value)) {
    if (key === "background_color") {
      return areVectorsEqual(value, { x: 0, y: 0, z: 0, w: 0 });
    }
  }
  if (typeof value === "number") {
    if (key === "max_nodes") {
      return value === 512;
    }
  }
  return false;
}

/**
 * Reducer function that serializes GUI node data.
 * @param data - The cumulative serialized GUI node data.
 * @param guiNodeData - The GUI node data to be serialized.
 * @returns The updated cumulative serialized GUI node data.
 */
function guiNodeSerializer(data: string, guiNodeData: GUINodeData): string {
  const completeKeys = Object.keys(guiNodeData) as (keyof GUINodeData)[];
  completeKeys.sort(orderGUINodeProperties);
  if (isGUITemplateType(guiNodeData.type) || isGUIReplacedByTemplate(guiNodeData)) {
    const node = completeKeys.reduce((serializedProperties: string, key) => {
      const value = guiNodeData[key];
      const property: [keyof GUINodeData, GUINodeData[keyof GUINodeData]] = [key, value];
      if (isPropertyTemplate(key, value, guiNodeData)) {
        const serializedTemplate = serializeTemplateProperty(guiNodeData);
        return `${serializedProperties}${serializedTemplate}`;
      } else if (isPropertyReplaceTemplate(key, value, guiNodeData)) {
        const serializedTemplate = serializeReplacementTemplateProperty(guiNodeData); 
        return `${serializedProperties}${serializedTemplate}`;
      } else if (shouldOmitGUIResourceNodeProperty(property)) {
        return serializedProperties;
      }
      return propertySerializer<GUINodeData>(serializedProperties, property);
    }, "");
    return `${data}nodes {\n${indentLines(node)}\n}\n`;
  } else {
    const isSpineNode = isGUIReplacedBySpine(guiNodeData);
    const spineProperties = isSpineNode ? serializeReplacementSpineProperties(guiNodeData) : "";
    const node = completeKeys.reduce((serializedProperties: string, key) => {
      const value = guiNodeData[key];
      const property: [ keyof GUINodeData, GUINodeData[keyof GUINodeData] ] = [key, value];
      if (isSpineNode && shouldOmitGUISpineNodeProperty(key)) {
        return serializedProperties;
      } else if (shouldOmitGUINodeProperty(property, guiNodeData)) {
        return serializedProperties;
      } else if (isPropertyColor(key, value)) {
        const serializedColor = serializeColorProperty(value);
        return `${serializedProperties}${serializedColor}`;
      } else if (isPropertyOutline(key, value)) {
        const serializedColor = serializeOutlineProperty(value);
        return `${serializedProperties}${serializedColor}`;
      } else if (isPropertyShadow(key, value)) {
        const serializedColor = serializeShadowProperty(value);
        return `${serializedProperties}${serializedColor}`;
      } else if (isPropertyPosition(key, value)) {
        const serializedColor = serializePositionProperty(value);
        return `${serializedProperties}${serializedColor}`;
      } else if (isPropertyRotation(key, value)) {
        const serializedColor = serializeRotationProperty(value);
        return `${serializedProperties}${serializedColor}`;
      } else if (isPropertyScale(key, value)) {
        const serializedColor = serializeScaleProperty(value);
        return `${serializedProperties}${serializedColor}`;
      } else if (isPropertyText(key, value)) {
        const serializedColor = serializeTextProperty(value, guiNodeData.text_case);
        return `${serializedProperties}${serializedColor}`;
      } else if (isPropertyCustomType(key, value)) {
        return propertySerializer<GUINodeData>(serializedProperties, property, false);
      }
      return propertySerializer<GUINodeData>(serializedProperties, property);
    }, "");
    return `${data}nodes {\n${indentLines(`${node}${spineProperties}`.trimEnd())}\n}\n`;
  }
}

function shouldOmitGUIResourceNodeProperty(property: [keyof GUINodeData, GUINodeData[keyof GUINodeData]]): boolean {
  const [key] = property;
  if (EXCLUDED_TEMPLATE_PROPERTY_KEYS.includes(key)) {
    return true;
  }
  if (PROJECT_CONFIG.omitDefaultValues) {
    return isGUINodePropertyDefaultValue(property);
  }
  return false;
}

function shouldOmitGUINodeProperty(property: [keyof GUINodeData, GUINodeData[keyof GUINodeData]], guiNodeData: GUINodeData): boolean {
  const [ key ] = property;
  if (EXCLUDED_PROPERTY_KEYS.includes(key)) {
    return true;
  }
  if (PROJECT_CONFIG.omitDefaultValues) {
    return isGUINodePropertyDefaultValue(property, guiNodeData);
  }
  return false;
}

function isGUINodePropertyDefaultValue([key, value]: [keyof GUINodeData, GUINodeData[keyof GUINodeData]], guiNodeData?: GUINodeData): boolean {
  if (key === "size") {
    if (isVector4(value)) {
      if (guiNodeData && guiNodeData.texture && guiNodeData.size_mode == "SIZE_MODE_AUTO" && !isGUIReplacedBySpine(guiNodeData)) {
        return true;
      }
      return areVectorsEqual(value, { x: 0, y: 0, z: 0, w: 0 });
    }
    return false;
  }
  if (key === "size_mode") {
    return value === "SIZE_MODE_MANUAL"; 
  }
  if (key === "pivot") {
    return value === "PIVOT_CENTER";
  }
  if (key === "adjust_mode") {
    return value === "ADJUST_MODE_FIT";
  }
  if (key === "clipping_mode") {
    return value === "CLIPPING_MODE_NONE";
  }
  if (key === "blend_mode") {
    return value === "BLEND_MODE_ALPHA";
  }
  if (key === "xanchor") {
    return value === "XANCHOR_NONE";
  }
  if (key === "yanchor") {
    return value === "YANCHOR_NONE";
  }
  if (isVector4(value)) {
    if (key === "scale" || key === "color") {
      return areVectorsEqual(value, { x: 1, y: 1, z: 1, w: 1 });
    }
    if (key === "position" || key === "rotation" || key === "slice9") {
      return areVectorsEqual(value, { x: 0, y: 0, z: 0, w: 0 });
    }
    if (key === "outline" || key === "shadow") {
      return areVectorsEqual(value, { x: 0, y: 0, z: 0, w: 0 });
    }
  }
  if (typeof value === "string") {
    return value === "";
  }
  if (typeof value === "number") {
    if (key === "text_leading" || key === "outline_alpha" || key === "shadow_alpha" || key === "alpha") {
      return value === 1;
    }
    if (key === "text_tracking" || key === "custom_type") {
      return value === 0;
    }
  }
  if (typeof value === "boolean") {
    if (key === "visible" || key === "enabled" || key === "clipping_visible") {
      return value === true;
    }
    if (key === "inherit_alpha" || key === "clipping_inverted" || key === "line_break" || key === "template_node_child") {
      return value === false;
    }
  }
  return false;
}

/**
 * Serializes the texture data.
 * @param textureData - The texture data to be serialized.
 * @returns The serialized texture data.
 */
function serializeGUITextureData(textureData?: TextureResourceData) {
  if (textureData) {
    const data = Object.entries(textureData).reduce(textureDataSerializer, "");
    return data;
  }
  return "";
}

/**
 * Reducer function that serializes texture data.
 * @param data - The cumulative serialized texture data.
 * @param name - The name of the texture.
 * @param texture - The texture data to be serialized.
 * @returns The updated cumulative serialized texture data.
 */

function textureDataSerializer(data: string, [name, texture]: [string, TextureAtlasData]): string {
  const serializedTexture = `name: "${name}"\ntexture: "${texture.path}"`;
  return `${data}textures {\n${indentLines(serializedTexture)}\n}\n`;
}

/**
 * Serializes the font data.
 * @param fontData - The font data to be serialized.
 * @returns The serialized font data.
 */
function serializeGUIFontsData(fontData?: FontData) {
  if (fontData) {
    const data = Object.entries(fontData).reduce(fontsDataSerializer, "");
    return data;
  }
  return "";
}

/**
 * Reducer function that serializes font data.
 * @param data - The cumulative serialized font data.
 * @param name - The name of the font.
 * @param fontPath - The path to the font.
 * @returns The updated cumulative serialized font data.
 */
function fontsDataSerializer(data: string, [name, fontPath]: [string, string]): string {
  const serializedFont = `name: "${name}"\nfont: "${fontPath}"`;
  return `${data}fonts {\n${indentLines(serializedFont)}\n}\n`;
}

/**
 * Serializes the layer data.
 * @param layerData - The layer data to be serialized.
 * @returns The serialized layer data.
 */
function serializeGUILayersData(layerData?: LayerData) {
  if (layerData) {
    const data = layerData.reduce(layerDataSerializer, "");
    return data;
  }
  return "";
}

/**
 * Reducer function that serializes layer data.
 * @param data - The cumulative serialized layer data.
 * @param layer - The layer name.
 * @returns The updated cumulative serialized layer data.
 */
function layerDataSerializer(data: string, layer: string): string {
  const serializedLayer = `name: "${layer}"`;
  return `${data}layers\n{\n${indentLines(serializedLayer)}\n}\n`;
}

function serializeGUISpineData(spineData?: SpineResourceData) {
  if (spineData) {
    const data = Object.entries(spineData).reduce(spineDataSerializer, "");
    return data;
  }
  return "";
}

function spineDataSerializer(data: string, [name, path]: [string, string]) {
  const serializedSpine = `name: "${name}"\npath: "${path}"`;
  return `${data}resources\n{\n${indentLines(serializedSpine)}\n}\n`;
}

/**
 * Serializes the template data.
 * @param guiData - The GUI data to be serialized.
 * @param asTemplate - Whether the GUI node should be serialized as a template.
 * @returns The serialized template data.
 */
function serializeTemplateData(guiData: GUIData, asTemplate: boolean) {
  if (asTemplate) {
    return {
      template: true,
      templateName: guiData.nodes[0].template_name,
      templatePath: guiData.nodes[0].template_path,
    };
  }
  return {};
}

function orderGUINodeProperties(key1: keyof GUINodeData, key2: keyof GUINodeData) {
  const index1 = GUI_NODE_PROPERTY_ORDER.indexOf(key1);
  const index2 = GUI_NODE_PROPERTY_ORDER.indexOf(key2);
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

function isPropertyColor(key: keyof GUINodeData, value: GUINodeData[keyof GUINodeData]): value is Vector4 {
  return key === "color" && isVector4(value);
}

function isPropertyOutline(key: keyof GUINodeData, value: GUINodeData[keyof GUINodeData]): value is Vector4 {
  return key === "outline" && isVector4(value);
}

function isPropertyShadow(key: keyof GUINodeData, value: GUINodeData[keyof GUINodeData]): value is Vector4 {
  return key === "shadow" && isVector4(value);
}

function isPropertyPosition(key: keyof GUINodeData, value: GUINodeData[keyof GUINodeData]): value is Vector4 {
  return key === "position" && isVector4(value);
}

function isPropertyRotation(key: keyof GUINodeData, value: GUINodeData[keyof GUINodeData]): value is Vector4 {
  return key === "rotation" && isVector4(value);
}

function isPropertyScale(key: keyof GUINodeData, value: GUINodeData[keyof GUINodeData]): value is Vector4 {
  return key === "scale" && isVector4(value);
}

/**
 * Determines whether the property is the custom node type, which is an integer hash in Defold and must not be formatted as a float.
 */
function isPropertyCustomType(key: keyof GUINodeData, value: GUINodeData[keyof GUINodeData]): value is number {
  return key === "custom_type" && typeof value === "number";
}

function isPropertyText(key: keyof GUINodeData, value: GUINodeData[keyof GUINodeData]): value is string {
  return key === "text" && typeof value === "string";
}

function isPropertyTemplate(key: keyof GUINodeData, value: GUINodeData[keyof GUINodeData], guiNodeData: GUINodeData): value is boolean {
  return key === "template" && typeof value === "boolean" && value && !!guiNodeData.template_name;
}

function isPropertyReplaceTemplate(key: keyof GUINodeData, value: GUINodeData[keyof GUINodeData], guiNodeData: GUINodeData): value is boolean {
  return key === "replace_template" && typeof value === "boolean" && value && !!guiNodeData.replace_template_name;
}


function serializeTemplateProperty(guiNodeData: GUINodeData) {
  const templateDirectoryPath = toResourcePath(guiNodeData.template_path);
  const templatePath = generateTemplatePath(templateDirectoryPath, guiNodeData.template_name);
  const template = `template: "${templatePath}"\n`;
  return template;
}

function serializeReplacementTemplateProperty(guiNodeData: GUINodeData) {
  const { replace_template_path: path, replace_template_name: name } = guiNodeData;
  const templateDirectoryPath = toResourcePath(path);
  const templatePath = generateTemplatePath(templateDirectoryPath, name);
  const template = `template: "${templatePath}"\n`;
  return template;
}

/**
 * Determines whether the property is omitted for Spine GUI nodes, as it has no meaning for them in Defold.
 * @param key - The property key.
 * @returns True if the property is omitted, otherwise false.
 */
function shouldOmitGUISpineNodeProperty(key: keyof GUINodeData): boolean {
  return EXCLUDED_SPINE_PROPERTY_KEYS.includes(key);
}

/**
 * Serializes the Spine GUI node properties: the Spine scene alias (registered in the GUI resources), the default animation and the skin.
 * @param guiNodeData - The GUI node replaced by the Spine scene.
 * @returns The serialized Spine properties.
 */
function serializeReplacementSpineProperties(guiNodeData: GUINodeData) {
  const { replace_spine_name: name, replace_spine_default_animation: defaultAnimation, replace_spine_skin: skin } = guiNodeData;
  const scene = `spine_scene: "${name}"\n`;
  const animation = defaultAnimation ? `spine_default_animation: "${defaultAnimation}"\n` : "";
  const skinProperty = skin ? `spine_skin: "${skin}"\n` : "";
  return `${scene}${animation}${skinProperty}`;
}

function serializeColorProperty(color: Vector4): string {
  const serializedColor = serializeVector4Property<GUINodeData>("color", color, true, vector4(1, 1, 1, 0));
  if (serializedColor) {
    return `${serializedColor}\n`;
  }
  return "";
}

function serializeOutlineProperty(outline: Vector4): string {
  const serializedOutline = serializeVector4Property<GUINodeData>("outline", outline, true, vector4(0));
  if (serializedOutline) {
    return `${serializedOutline}\n`;
  }
  return "";
}

function serializeShadowProperty(shadow: Vector4): string {
  const serializedShadow = serializeVector4Property<GUINodeData>("shadow", shadow, true, vector4(0));
  if (serializedShadow) {
    return `${serializedShadow}\n`;
  }
  return "";
}

function serializePositionProperty(position: Vector4): string {
  const serializedPosition = serializeVector4Property<GUINodeData>("position", position, true, vector4(0));
  if (serializedPosition) {
    return `${serializedPosition}\n`;
  }
  return "";
}

function serializeRotationProperty(rotation: Vector4): string {
  const serializedRotation = serializeVector4Property<GUINodeData>("rotation", rotation, true, vector4(0));
  if (serializedRotation) {
    return `${serializedRotation}\n`;
  }
  return "";
}

function serializeScaleProperty(scale: Vector4): string {
  const serializedScale = serializeVector4Property<GUINodeData>("scale", scale, true, vector4(1));
  if (serializedScale) {
    return `${serializedScale}\n`;
  }
  return "";
}

function serializeTextProperty(text: string, textCase?: TextCase): string {
  const resolvedText = resolveTextForm(text, textCase);
  const serializedText = serializeProperty<GUINodeData>("text", resolvedText);
  if (serializedText) {
    return `${serializedText}\n`;
  }
  return "";
}
