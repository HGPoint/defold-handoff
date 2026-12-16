/**
 * Handles operations with GUI nodes.
 * @packageDocumentation
 */

import config from "config/config.json";
import { isLayerSkipped } from "utilities/data";
import { getPluginData, isFigmaBox, isFigmaComponent, isFigmaComponentInstance, isFigmaSlice, isFigmaSlot, isLayerData, isLayerExportable, isLayerSpriteHolder, resolveFigmaNodeId } from "utilities/figma";
import { exportGUIData, exportGUIPSDData, exportGUIResources, exportGUISpineData, extractGUIAtlasData } from "utilities/guiExport";
import { postprocessGUIData, postProcessGUIPSDData, postProcessGUISpineAttachmentsData, postProcessGUISpineData, preprocessGUIData } from "utilities/guiProcessing";
import { serializeGUIData, serializeGUISchemeData } from "utilities/guiSerialization";
import { completeGUIData, ensureGUILayer, extractGUIOriginalData, updateGUIData, updateGUILayer } from "utilities/guiUpdate";
import { inferGUINodeType, inferTextScale } from "utilities/inference";
import { isVector4 } from "utilities/math";
import { isSlice9PlaceholderLayer } from "utilities/slice9";
import { calculateGUITextNodeScale } from "utilities/text";

export const GUI_EXPORT_PIPELINE: TransformPipeline<GUIExportPipelineData, GUIData> = {
  extractResources: exportGUIResources,
  beforeTransform: preprocessGUIData,
  transform: exportGUIData,
  afterTransform: postprocessGUIData,
};

export const GUI_SERIALIZATION_PIPELINE: TransformPipeline<GUIData, SerializedGUIData> = {
  transform: serializeGUIData,
};

export const GUI_SCHEME_SERIALIZATION_PIPELINE: TransformPipeline<GUIData, SerializedGUIData> = {
  transform: serializeGUISchemeData
};

export const GUI_ATLASES_EXTRACT_PIPELINE: TransformPipeline<GUIExportPipelineData, AtlasLayer[]> = {
  extractResources: exportGUIResources,
  transform: extractGUIAtlasData,
};

export const GUI_SPINES_EXPORT_PIPELINE: TransformPipeline<GUIData, SpineData> = {
  transform: exportGUISpineData,
  afterTransform: postProcessGUISpineData,
};

export const GUI_SPINE_ATTACHMENTS_EXPORT_PIPELINE: TransformPipeline<GUIData, SpineData> = {
  transform: exportGUISpineData,
  afterTransform: postProcessGUISpineAttachmentsData,
};

export const GUI_PSD_EXPORT_PIPELINE: TransformPipeline<GUIData, PSDData> = {
  transform: exportGUIPSDData,
  afterTransform: postProcessGUIPSDData,
};

export const GUI_UPDATE_PIPELINE: UpdatePipeline<PluginGUINodeData> = {
  ensureLayer: ensureGUILayer,
  extractOriginalData: extractGUIOriginalData,
  beforeUpdate: completeGUIData,
  update: updateGUIData,
  afterUpdate: updateGUILayer,
};

/**
 * Determines whether the GUI node type is box.
 * @param type - The type to check.
 * @returns True if the type is box, otherwise false.
 */
export function isGUIBoxType(type: GUINodeType) {
  return type === "TYPE_BOX";
}

/**
 * Determines whether the GUI node type is text.
 * @param type - The type to check.
 * @returns True if the type is text, otherwise false.
 */
export function isGUITextType(type: GUINodeType) {
  return type === "TYPE_TEXT";
}

/**
 * Determines whether the GUI node type is template.
 * @param type - The type to check.
 * @returns True if the type is template, otherwise false.
 */
export function isGUITemplateType(type: GUINodeType) {
  return type === "TYPE_TEMPLATE";
}

/**
 * Determines whether the GUI node is replaced by a template reference.
 * The path is optional: an empty path places the template at the project root.
 * @param data - The GUI node data.
 * @returns True if the node is replaced by a template, otherwise false.
 */
export function isGUIReplacedByTemplate(data: GUINodeData) {
  const { replace_template: replace, replace_template_name: name } = data;
  return replace && !!name;
}

/**
 * Custom node type of Spine GUI nodes, registered by the Defold Spine extension (hash of "Spine").
 */
export const SPINE_GUI_NODE_CUSTOM_TYPE = 405028931;

/**
 * Determines whether the GUI node is replaced by a Spine scene.
 * The Spine path is optional, as it is a folder relative to the project's Spine assets path.
 * @param data - The GUI node settings to check.
 * @returns True if the GUI node is replaced by a Spine scene, otherwise false.
 */
export function isGUIReplacedBySpine(data: Pick<GUINodeSettingsData, "replace_spine" | "replace_spine_name">) {
  const { replace_spine: replace, replace_spine_name: name } = data;
  return replace && !!name;
}

/**
 * Collects the ancestors of the layer that become GUI nodes on export, from the closest one up to the GUI root.
 * Slots are passed through, as they are always skipped.
 * @param layer - The Figma layer to collect ancestors for.
 * @returns The box ancestors of the layer.
 */
function collectGUIBoxAncestors(layer: SceneNode): BoxLayer[] {
  const { parent } = layer;
  if (parent && isFigmaSlot(parent)) {
    return collectGUIBoxAncestors(parent);
  }
  if (parent && isFigmaBox(parent)) {
    return [parent, ...collectGUIBoxAncestors(parent)];
  }
  return [];
}

/**
 * Resolves the scale factor of the GUI node ancestor, which is inherited by its children in Defold.
 * @param layer - The ancestor layer.
 * @returns The ancestor's own scale factor, or 1 if the ancestor is skipped on export.
 */
function resolveGUIAncestorScaleFactor(layer: BoxLayer): number {
  const data = getPluginData(layer, "defoldGUINode");
  if (isLayerSkipped(layer, data)) {
    return 1;
  }
  return data?.scale_factor || config.guiNodeDefaultSpecialValues.scale_factor;
}

/**
 * Resolves the cumulative scale factor the layer inherits from its GUI node ancestors.
 * @param layer - The Figma layer to resolve the inherited scale factor for.
 * @returns The inherited scale factor.
 */
export function resolveGUIInheritedScaleFactor(layer: SceneNode): number {
  return collectGUIBoxAncestors(layer).
    map(resolveGUIAncestorScaleFactor).
    reduce((scaleFactor, ancestorScaleFactor) => scaleFactor * ancestorScaleFactor, 1);
}

/**
 * Infers the scale the text layer gets as a GUI text node in Defold.
 * @param layer - The text layer to infer the scale for.
 * @returns The Defold text node scale.
 */
export function inferGUITextNodeScale(layer: TextNode): Vector4 {
  const textScale = inferTextScale(layer);
  const inheritedScaleFactor = resolveGUIInheritedScaleFactor(layer);
  return calculateGUITextNodeScale(textScale, inheritedScaleFactor);
}

/**
 * Determines whether the Figma layer is a GUI node template.
 * @param layer - The Figma layer to check.
 * @returns True if the Figma layer is a GUI node template, otherwise false.
 */
export function isGUITemplate(layer: ExportableLayer) {
  if (isLayerData(layer)) {
    const pluginData = getPluginData(layer, "defoldGUINode");
    if (pluginData) {
      const { template } = pluginData;
      return template;
    }
  }
  return false;
}

export function hasGUITexture(node: GUINodeData): node is GUINodeData & { texture: string, texture_size: Vector4 } {
  return !!node.texture && typeof node.texture === "string" && !!node.texture_size && isVector4(node.texture_size);
}

export function hasExportableLayer(node: GUINodeData): node is GUINodeData & { exportable_layer: ExportableLayer } {
  return !!node.exportable_layer && !!node.exportable_layer_id && !!node.exportable_layer_name;
}

/**
 * Retrieves the GUI node plugin data bound to the Figma layer, from default and inferred values.
 * @param layer - The Figma layer to retrieve the plugin data from.
 * @returns The GUI node plugin data.
 */
export function getGUINodePluginData(layer: Exclude<ExportableLayer, SliceLayer>): PluginGUINodeData {
  const pluginData = getPluginData(layer, "defoldGUINode");
  const id = pluginData?.id || layer.name;
  const type = pluginData?.type || inferGUINodeType(layer);
  const exportVariants = pluginData?.export_variants || "";
  return {
    ...config.guiNodeDefaultValues,
    ...config.guiNodeDefaultSpecialValues,
    ...pluginData,
    id,
    type,
    export_variants: exportVariants,
    figma_node_type: layer.type,
    figma_node_id: resolveFigmaNodeId(layer)
  };
}

/**
 * Resolves the GUI node plugin data from the Figma layer.
 * @param layer - The Figma layer to resolve the plugin data from.
 * @returns The resolved GUI node plugin data or null if not found.
 */
export function resolveGUINodePluginData(layer: ExportableLayer) {
  if (!isFigmaSlice(layer)) {
    const data = getPluginData(layer, "defoldGUINode");
    if (data) {
      return data;
    }
  }
  return null;
}

/**
 * Resolves the GUI node name prefix.
 * @param shouldSkip - Whether the GUI node should be skipped.
 * @param options - The GUI node data export options.
 * @returns The resolved GUI node name prefix.
 */
export function resolveGUINodeNamePrefix(shouldSkip: boolean, options: GUINodeDataExportOptions): string {
  if (shouldSkip) {
    if (options.namePrefix) {
      return options.namePrefix;
    }
    return "";
  } else if (isFigmaComponentInstance(options.layer) || isFigmaComponent(options.layer)) {
    const data = getPluginData(options.layer, "defoldGUINode");
    if (data?.template) {
      if (options.namePrefix) {
        return options.namePrefix;
      }
      return "";
    }
    if (options.namePrefix) {
      return `${options.namePrefix}${options.layer.name}_`;
    }
    return `${options.layer.name}_`;
  } if (options.namePrefix) {
    return options.namePrefix;
  }
  return "";
}

/**
 * Resolves the GUI node forced name.
 * @param layer - The Figma layer to resolve the forced name for.
 * @returns The resolved GUI node forced name.
 */
export async function resolveGUINodeForcedName(layer: ExportableLayer, parentOptions: GUINodeDataExportOptions, parentGUINodeData: GUINodeData): Promise<string | undefined> {
  const { parent } = layer;
  if (parent) {
    if (parentGUINodeData.skip && parentOptions.forcedName && isSlice9PlaceholderLayer(parent)) {
      return parentOptions.forcedName;
    }
    if (isLayerExportable(parent) && await isLayerSpriteHolder(parent)) {
      return parent.name;
    }
  }
  return undefined;
}

/**
 * Resolves the GUI node file path.
 * @param pluginData - The plugin data to resolve the file path from.
 * @returns The resolved GUI node file path.
 */
export function resolveGUIFilePath(data?: WithNull<PluginGUINodeData>) {
  return data?.path || config.guiNodeDefaultSpecialValues.path;
}

/**
 * Resolves the GUI node type.
 * @param layer - The Figma layer to resolve the type for.
 * @param pluginData - The plugin data to resolve the type from.
 * @returns The resolved GUI node type.
 */
export function resolvesGUINodeType(layer: ExportableLayer, pluginData?: WithNull<PluginGUINodeData>): GUINodeType {
  if (pluginData?.template) {
    return "TYPE_TEMPLATE";
  }
  return inferGUINodeType(layer);
}

/**
 * Resolves components of the export variant.
 * @param exportVariant - The export variant to resolve the components from.
 * @returns The resolved export variant components.
 */
export function resolveGUINodeExportVariantComponents(exportVariant: string) {
  return exportVariant.split("=").map(value => value.trim());
}
