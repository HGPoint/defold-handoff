/**
 * GUI node helpers, plus GUI pipelines.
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

/**
 * Pipeline that turns layers into GUI data.
 */
export const GUI_EXPORT_PIPELINE: TransformPipeline<GUIExportPipelineData, GUIData> = {
  extractResources: exportGUIResources,
  beforeTransform: preprocessGUIData,
  transform: exportGUIData,
  afterTransform: postprocessGUIData,
};

/**
 * Pipeline that serializes GUI files.
 */
export const GUI_SERIALIZATION_PIPELINE: TransformPipeline<GUIData, SerializedGUIData> = {
  transform: serializeGUIData,
};

/**
 * Pipeline that generates GUI scheme code.
 */
export const GUI_SCHEME_SERIALIZATION_PIPELINE: TransformPipeline<GUIData, SerializedGUIData> = {
  transform: serializeGUISchemeData
};

/**
 * Pipeline that finds the atlases a GUI uses.
 */
export const GUI_ATLASES_EXTRACT_PIPELINE: TransformPipeline<GUIExportPipelineData, AtlasLayer[]> = {
  extractResources: exportGUIResources,
  transform: extractGUIAtlasData,
};

/**
 * Pipeline that turns GUI into Spine skeletons.
 */
export const GUI_SPINES_EXPORT_PIPELINE: TransformPipeline<GUIData, SpineData> = {
  transform: exportGUISpineData,
  afterTransform: postProcessGUISpineData,
};

/**
 * Pipeline that turns GUI into Spine attachments.
 */
export const GUI_SPINE_ATTACHMENTS_EXPORT_PIPELINE: TransformPipeline<GUIData, SpineData> = {
  transform: exportGUISpineData,
  afterTransform: postProcessGUISpineAttachmentsData,
};

/**
 * Pipeline that turns GUI into PSD data.
 */
export const GUI_PSD_EXPORT_PIPELINE: TransformPipeline<GUIData, PSDData> = {
  transform: exportGUIPSDData,
  afterTransform: postProcessGUIPSDData,
};

/**
 * Pipeline that applies UI edits to GUI nodes.
 */
export const GUI_UPDATE_PIPELINE: UpdatePipeline<PluginGUINodeData> = {
  ensureLayer: ensureGUILayer,
  extractOriginalData: extractGUIOriginalData,
  beforeUpdate: completeGUIData,
  update: updateGUIData,
  afterUpdate: updateGUILayer,
};

/**
 * Checks whether the GUI node type is box.
 * @param type - Type to check.
 * @returns Whether the type is box.
 */
export function isGUIBoxType(type: GUINodeType) {
  return type === "TYPE_BOX";
}

/**
 * Checks whether the GUI node type is text.
 * @param type - Type to check.
 * @returns Whether the type is text.
 */
export function isGUITextType(type: GUINodeType) {
  return type === "TYPE_TEXT";
}

/**
 * Checks whether the GUI node type is template.
 * @param type - Type to check.
 * @returns Whether the type is template.
 */
export function isGUITemplateType(type: GUINodeType) {
  return type === "TYPE_TEMPLATE";
}

/**
 * Checks whether the GUI node is replaced by a template reference.
 * @param data - GUI node data.
 * @returns Whether the node is replaced by a template.
 */
export function isGUIReplacedByTemplate(data: GUINodeData) {
  const { replace_template: replace, replace_template_name: name } = data;
  return replace && !!name;
}

/**
 * Custom node type of Spine GUI nodes (hash of "Spine").
 */
export const SPINE_GUI_NODE_CUSTOM_TYPE = 405028931;

/**
 * Checks whether the GUI node is replaced by a Spine scene.
 * @param data - GUI node settings to check.
 * @returns Whether the GUI node is replaced by a Spine scene.
 */
export function isGUIReplacedBySpine(data: Pick<GUINodeSettingsData, "replace_spine" | "replace_spine_name">) {
  const { replace_spine: replace, replace_spine_name: name } = data;
  return replace && !!name;
}

/**
 * Collects a layer's ancestors that become GUI nodes, closest first.
 * @param layer - Layer to collect ancestors for.
 * @returns Box ancestors of the layer.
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
 * Gets the scale factor a GUI ancestor passes to its children.
 * @param layer - Ancestor layer.
 * @returns Scale factor, or 1 if the ancestor is skipped.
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
 * @param layer - Layer to resolve the inherited scale factor for.
 * @returns Inherited scale factor.
 */
export function resolveGUIInheritedScaleFactor(layer: SceneNode): number {
  return collectGUIBoxAncestors(layer).
    map(resolveGUIAncestorScaleFactor).
    reduce((scaleFactor, ancestorScaleFactor) => scaleFactor * ancestorScaleFactor, 1);
}

/**
 * Finds the nearest ancestor that becomes the layer's parent GUI node on export.
 * @param layer - Layer to find the export parent for.
 * @returns Export parent, or null if the layer would be at the GUI root.
 */
export function findGUIExportParent(layer: SceneNode): WithNull<BoxLayer> {
  const ancestors = collectGUIBoxAncestors(layer);
  const exportParent = ancestors.find(isGUIExportParent);
  return exportParent ?? null;
}

/**
 * Checks whether an ancestor is exported as a GUI node rather than skipped.
 * @param layer - Ancestor layer.
 * @returns Whether the ancestor is exported.
 */
function isGUIExportParent(layer: BoxLayer): boolean {
  const data = getPluginData(layer, "defoldGUINode");
  return !isLayerSkipped(layer, data);
}

/**
 * Infers the scale the text layer gets as a GUI text node in Defold.
 * @param layer - Text layer to infer the scale for.
 * @returns Defold text node scale.
 */
export function inferGUITextNodeScale(layer: TextNode): Vector4 {
  const textScale = inferTextScale(layer);
  const inheritedScaleFactor = resolveGUIInheritedScaleFactor(layer);
  return calculateGUITextNodeScale(textScale, inheritedScaleFactor);
}

/**
 * Checks whether the layer is a GUI node template.
 * @param layer - Layer to check.
 * @returns Whether the layer is a GUI node template.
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

/**
 * Checks whether a GUI node has a texture and texture size.
 * @param node - GUI node.
 * @returns Whether it is textured.
 */
export function hasGUITexture(node: GUINodeData): node is GUINodeData & { texture: string, texture_size: Vector4 } {
  return !!node.texture && typeof node.texture === "string" && !!node.texture_size && isVector4(node.texture_size);
}

/**
 * Checks whether a GUI node references its source layer.
 * @param node - GUI node.
 * @returns Whether it has a source layer.
 */
export function hasExportableLayer(node: GUINodeData): node is GUINodeData & { exportable_layer: ExportableLayer } {
  return !!node.exportable_layer && !!node.exportable_layer_id && !!node.exportable_layer_name;
}

/**
 * Retrieves the GUI node plugin data bound to the layer, from default and inferred values.
 * @param layer - Layer to retrieve the plugin data from.
 * @returns GUI node plugin data.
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
 * Resolves the GUI node plugin data from the layer.
 * @param layer - Layer to resolve the plugin data from.
 * @returns GUI node plugin data or null if not found.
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
 * @param options - GUI node data export options.
 * @returns GUI node name prefix.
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
 * Gets a name forced on a GUI node by its slice 9 placeholder or sprite holder parent.
 * @param layer - Layer.
 * @param parentOptions - Parent export options.
 * @param parentGUINodeData - Parent GUI node.
 * @returns Forced name, or undefined.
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
 * Gets a GUI file path from its node data.
 * @param data - GUI node data.
 * @returns File path.
 */
export function resolveGUIFilePath(data?: WithNull<PluginGUINodeData>) {
  return data?.path || config.guiNodeDefaultSpecialValues.path;
}

/**
 * Resolves the GUI node type.
 * @param layer - Layer to resolve the type for.
 * @param pluginData - Plugin data to resolve the type from.
 * @returns GUI node type.
 */
export function resolvesGUINodeType(layer: ExportableLayer, pluginData?: WithNull<PluginGUINodeData>): GUINodeType {
  if (pluginData?.template) {
    return "TYPE_TEMPLATE";
  }
  return inferGUINodeType(layer);
}

/**
 * Resolves components of the export variant.
 * @param exportVariant - Export variant to resolve the components from.
 * @returns Export variant components.
 */
export function resolveGUINodeExportVariantComponents(exportVariant: string) {
  return exportVariant.split("=").map(value => value.trim());
}
