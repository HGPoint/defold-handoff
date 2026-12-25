/**
 * Exports layers as GUI data.
 * @packageDocumentation
 */

import config from "config/config.json";
import { findAtlases, reduceAtlasIdsFromResources } from "utilities/atlas";
import { canProcessChildLayer, isLayerSkipped } from "utilities/data";
import { areEqualComponentPropertySets, equalExposedComponentProperties, findMainFigmaComponent, getPluginData, hasChildren, isFigmaBox, isFigmaComponentInstance, isFigmaRectangle, isFigmaSlice, isFigmaText, isLayerData, isLayerSprite, isVisible, resolveExportChildren } from "utilities/figma";
import { isGUITemplate, resolveGUIFilePath, resolveGUINodeForcedName, resolveGUINodeNamePrefix, resolveGUINodePluginData } from "utilities/gui";
import { convertBoxGUINodeData, convertGUIData, convertImpliedBoxGUINodeData, convertTextGUINodeData, convertTextSpriteGUINodeData } from "utilities/guiConversion";
import { captureGUINodeDataSnapshot, restoreGUINodeDataSnapshot, trySyncFollowingInstanceGUINodeData } from "utilities/guiOverrides";
import { extractGUIResourceData } from "utilities/guiResources";
import { inferGUIBox, inferGUIText, resolveGUIInferenceTarget, resolveLayerAbsoluteTransform } from "utilities/inference";
import { extractLayerData } from "utilities/layer";
import { vector4 } from "utilities/math";
import { resolveLayerOpacity, resolvePassThroughOpacity } from "utilities/opacity";
import { resolveProjectTargetScaleRatio } from "utilities/projectSettings";
import { resolvePSDFilePath, resolvePSDFileSize } from "utilities/psd";
import { generatePSDLayerData } from "utilities/psdExport";
import { isSlice9ServiceLayer, isUsedSlice9Layer } from "utilities/slice9";
import { resolveSpineFilePath, resolveSpineSkeletonData } from "utilities/spine";
import { generateSpineBoneData, generateSpineSkinData, generateSpineSlotData } from "utilities/spineExport";
import { generateAtlasesTextureData } from "utilities/texture";
import { isTextExportedAsSprite } from "utilities/textSprite";
import { extractExportVariants, reduceVariantValues } from "utilities/variantPipeline";

/**
 * Exports a GUI with its nodes.
 * @param layer - GUI layer.
 * @param resources - Collected resources.
 * @returns GUI data.
 */
export async function exportGUIData({ layer, parameters }: GUIExportPipelineData, resources?: PipelineResources): Promise<GUIData> {
  const { name } = layer;
  const { asTemplate, skipTargetScale } = parameters;
  const targetScaleRatio = skipTargetScale ? 1 : resolveProjectTargetScaleRatio();
  const rootData = resolveGUINodePluginData(layer);
  const size = resolveGUISize(layer);
  const exportOptions = resolveGUIExportOptions(layer, parameters);
  const gui = convertGUIData(rootData);
  const filePath = resolveGUIFilePath(rootData);
  const nodes = await generateGUINodeData(exportOptions);
  const data: GUIData = {
    name,
    gui,
    nodes,
    filePath,
    asTemplate,
    targetScaleRatio,
    size,
  };
  if (resources) {
    const { textures, fonts, layers, spines } = resources;
    if (textures) {
      data.textures = textures;
    }
    if (fonts) {
      data.fonts = fonts;
    }
    if (layers) {
      data.layers = layers;
    }
    if (spines) {
      data.spines = spines;
    }
  }
  return data;
}

/**
 * Gets a GUI layer's size.
 * @param layer - GUI layer.
 * @returns Size.
 */
function resolveGUISize(layer: ExportableLayer) {
  const { width: x, height: y } = layer;
  return vector4(x, y, 0, 0);
}

/**
 * Builds node export options for a GUI.
 * @param layer - GUI layer.
 * @param parameters - Export parameters.
 * @returns GUI node export options.
 */
function resolveGUIExportOptions(layer: ExportableLayer, parameters: GUINodeExportParameters): GUINodeDataExportOptions {
  const options: GUINodeDataExportOptions = {
    ...parameters,
    layer,
    atRoot: true,
    namePrefix: "",
    parentId: "",
    parentPivot: config.guiNodeDefaultValues.pivot,
    parentTransform: resolveLayerAbsoluteTransform(layer),
    parentSize: vector4(layer.width, layer.height, 0, 0),
    parentScaleFactor: config.guiNodeDefaultSpecialValues.scale_factor,
    clones: []
  };
  return options;
}

/**
 * Generates GUI nodes for a layer and its children.
 * @param options - GUI node data export options.
 * @returns GUI nodes.
 */
async function generateGUINodeData(options: GUINodeDataExportOptions): Promise<GUINodeData[]> {
  const { layer, textAsSprites } = options;
  if (canProcessGUIBoxNode(layer)) {
    return await generateGUIBoxNodeData({ layer, options });
  } else if (canProcessGUIImpliedBoxNode(layer)) {
    return generateGUIImpliedBoxNodeData(layer, options);
  } else if (canProcessGUITextNode(layer)) {
    if (isTextExportedAsSprite(layer, "defoldGUINode", textAsSprites)) {
      return await generateGUITextSpriteNodeData(layer, options);
    }
    return await generateGUITextNodeData(layer, options);
  }
  return [];
}

/**
 * Checks whether the layer can be processed as a GUI box node.
 * @param layer - Layer to check.
 * @returns Whether the layer can be processed as a GUI box node.
 */
function canProcessGUIBoxNode(layer: SceneNode): layer is BoxLayer {
  return (isVisible(layer) || isUsedSlice9Layer(layer)) && isFigmaBox(layer) && !isSlice9ServiceLayer(layer);
}

/**
 * Generates box GUI nodes for a layer and its children.
 * @param data - Layer and export options.
 * @returns GUI nodes.
 */
async function generateGUIBoxNodeData(data: GUIVariantPipelineData) {
  const { layer, options } = data;
  await tryInferGUINode(layer);
  const guiNodesData: GUINodeData[] = [];
  const guiNodeData = await convertBoxGUINodeData(layer, options);
  if (!guiNodeData.exclude || options.collapseTemplates) {
    const alreadyCloned = await isClonedLayer(layer, guiNodeData, options);
    if (!alreadyCloned || options.collapseTemplates) {
      if (guiNodeData.cloneable && !options.collapseTemplates && isFigmaComponentInstance(layer)) {
        const cloneData = await createGUINodeCloneData(layer);
        if (cloneData) {
          options.clones.push(cloneData);
        }
      }
      const shouldSkip = shouldSkipEmpty(layer, guiNodeData, options) || isLayerSkipped(layer, guiNodeData);
      if (!shouldSkip) {
        guiNodesData.push(guiNodeData);
      }
      if (await canProcessGUIBoxNodeChildren(layer, guiNodeData, options)) {
        const childrenData = await processGUIBoxNodeChildren(layer, guiNodeData, options, shouldSkip);
        if (shouldSkip) {
          guiNodesData.push(...childrenData);
        } else {
          if (!guiNodeData.children) {
            guiNodeData.children = [];
          }
          guiNodeData.children.push(...childrenData);
        }
      }
      if (canProcessGUIBoxNodeVariants(layer, guiNodeData, options)) {
        const variantData = await processGUIBoxNodeVariants(layer, guiNodeData, options, shouldSkip);
        if (shouldSkip) {
          guiNodesData.push(...variantData);
        } else {
          if (!guiNodeData.children) {
            guiNodeData.children = [];
          }
          guiNodeData.children.push(...variantData);
        }
      }
    }
  }
  return guiNodesData;
}

/**
 * Checks whether a layer is a visible rectangle.
 * @param layer - Layer.
 * @returns Whether it exports as a rectangle box.
 */
function canProcessGUIImpliedBoxNode(layer: SceneNode): layer is RectangleNode {
  return isVisible(layer) && isFigmaRectangle(layer);
}

/**
 * Generates a box GUI node for a rectangle.
 * @param layer - Rectangle.
 * @param options - Export options.
 * @returns GUI nodes.
 */
function generateGUIImpliedBoxNodeData(layer: RectangleNode, options: GUINodeDataExportOptions) {
  const guiNodesData: GUINodeData[] = [];
  const guiNodeData = convertImpliedBoxGUINodeData(layer, options);
  if (!guiNodeData.exclude) {
    guiNodesData.push(guiNodeData);
  }
  return guiNodesData;
}

/**
 * Checks whether the layer can be processed as a GUI text node.
 * @param layer - Layer to check.
 * @returns Whether the layer can be processed as a GUI text node.
 */
function canProcessGUITextNode(layer: SceneNode): layer is TextNode {
  return isVisible(layer) && isFigmaText(layer);
}

/**
 * Generates a text GUI node.
 * @param layer - Layer to generate GUI node data for.
 * @param options - GUI node data export options.
 * @returns GUI nodes.
 */
async function generateGUITextNodeData(layer: TextNode, options: GUINodeDataExportOptions) {
  await tryInferGUINode(layer);
  const guiNodesData: GUINodeData[] = [];
  const guiNodeData = convertTextGUINodeData(layer, options);
  if (!guiNodeData.exclude) {
    const shouldSkip = isLayerSkipped(layer, guiNodeData);
    if (!shouldSkip) {
      guiNodesData.push(guiNodeData);
    }
  }
  return guiNodesData;
}

/**
 * Generates a box GUI node for text exported as a sprite.
 * @param layer - Text layer.
 * @param options - Export options.
 * @returns GUI nodes.
 */
async function generateGUITextSpriteNodeData(layer: TextNode, options: GUINodeDataExportOptions) {
  await tryInferGUINode(layer);
  const guiNodesData: GUINodeData[] = [];
  const guiNodeData = await convertTextSpriteGUINodeData(layer, options);
  if (!guiNodeData.exclude) {
    const shouldSkip = isLayerSkipped(layer, guiNodeData);
    if (!shouldSkip) {
      guiNodesData.push(guiNodeData);
    }
  }
  return guiNodesData;
}

/**
 * Attempts to infer GUI node data.
 * @param layer - Layer to try to infer GUI node data for.
 */
async function tryInferGUINode(layer: ExportableLayer) {
  const target = await resolveGUIInferenceTarget(layer);
  if (isLayerData(target)) {
    const pluginData = getPluginData(target, "defoldGUINode");
    if (!pluginData?.exclude && !pluginData?.inferred) {
      if (isFigmaBox(target)) {
        await inferGUIBox(target);
      } else if (isFigmaText(target)) {
        await inferGUIText(target);
      }
    }
  }
  await trySyncFollowingInstanceGUINodeData(layer);
}

/**
 * Checks whether a layer is an already cloned layer.
 * @param layer - Layer to check.
 * @param guiNodeData - GUI node data of the layer.
 * @param options - GUI node data export options.
 * @returns Whether the layer is an already cloned layer.
 */
async function isClonedLayer(layer: BoxLayer, guiNodeData: GUINodeData, options: GUINodeDataExportOptions) {
  if (guiNodeData.cloneable && isFigmaComponentInstance(layer)) {
    const mainComponent = await findMainFigmaComponent(layer);
    if (mainComponent) {
      if (options.clones?.find((clone) => isGUINodeClone(clone, mainComponent, layer))) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Checks whether a GUI node is a clone of a main Figma component.
 * @param data - GUI node export clone data.
 * @param mainComponent - Main Figma component.
 * @param layer - Layer to check.
 * @returns Whether a matching clone is found.
 */
function isGUINodeClone(data: GUINodeExportCloneData, mainComponent: ComponentNode, layer: InstanceNode) {
  return (
    data.cloneOf === mainComponent &&
    areEqualComponentPropertySets(data.cloneInstance.componentProperties, layer.componentProperties) &&
    equalExposedComponentProperties(data.cloneInstance.exposedInstances, layer.exposedInstances)
  );
}

/**
 * Creates GUI node clone data.
 * @param clone - Layer to create data for.
 * @returns GUI node clone data.
 */
async function createGUINodeCloneData(clone: InstanceNode) {
  const mainComponent = await findMainFigmaComponent(clone);
  if (mainComponent) {
    return {
      cloneOf: mainComponent,
      cloneInstance: clone,
    };
  }
}

/**
 * Generates parent GUI node data export options.
 * @param layer - Layer to generate GUI node data export options for.
 * @param shouldSkip - Whether the layer should be skipped.
 * @param atRoot - Whether the layer is at the root level.
 * @param parentOptions - Parent GUI node data export options.
 * @param parentGUINodeData - Parent GUI node data.
 * @param parentLayer - Layer of the parent GUI node.
 * @returns Parent GUI node data export options.
 */
async function generateParentOptions(layer: ExportableLayer, shouldSkip: boolean, atRoot: boolean, parentOptions: GUINodeDataExportOptions, parentGUINodeData: GUINodeData, parentLayer: SceneNode): Promise<GUINodeDataExportOptions> {
  const namePrefix = resolveGUINodeNamePrefix(shouldSkip, parentOptions);
  const forcedName = await resolveGUINodeForcedName(layer, parentOptions, parentGUINodeData);
  const parentParameters = resolveGUINodeLayerOptions(shouldSkip, parentOptions, parentGUINodeData, parentLayer);
  const inheritedOpacity = resolveGUINodeInheritedOpacity(layer, shouldSkip, parentOptions, parentLayer);
  const { asTemplate, textAsSprites, collapseEmpty, collapseTemplates, variantPrefix, clones } = parentOptions;
  return {
    layer,
    atRoot,
    asTemplate,
    textAsSprites,
    collapseEmpty,
    collapseTemplates,
    namePrefix,
    variantPrefix,
    forcedName,
    clones,
    inheritedOpacity,
    ...parentParameters,
  };
}

/**
 * Resolves the opacity of a layer's ancestors that do not become GUI nodes: groups, slots and skipped layers. Defold passes on the opacity of the ones that do.
 * @param layer - Child layer.
 * @param shouldSkip - Whether the parent layer is skipped.
 * @param parentOptions - Parent GUI node data export options.
 * @param parentLayer - Parent layer.
 * @returns Opacity to apply to the child's node.
 */
function resolveGUINodeInheritedOpacity(layer: ExportableLayer, shouldSkip: boolean, parentOptions: GUINodeDataExportOptions, parentLayer: SceneNode): number {
  const passThroughOpacity = resolvePassThroughOpacity(layer, parentLayer);
  if (shouldSkip) {
    const { inheritedOpacity = 1 } = parentOptions;
    return passThroughOpacity * resolveLayerOpacity(parentLayer) * inheritedOpacity;
  }
  return passThroughOpacity;
}

/**
 * Resolves GUI node layer export options.
 * @param shouldSkip - Whether the layer should be skipped.
 * @param parentOptions - Parent GUI node data export options.
 * @param guiNodeData - GUI node data.
 * @param layer - Layer of the GUI node.
 * @returns GUI node layer export options.
 */
function resolveGUINodeLayerOptions(shouldSkip: boolean, parentOptions: GUINodeDataExportOptions, guiNodeData: GUINodeData, layer: SceneNode): ExportParentData {
  const { parentScaleFactor } = parentOptions;
  if (shouldSkip) {
    const { parentId, parentSize, parentPivot, parentTransform } = parentOptions;
    return {
      parentId,
      parentSize,
      parentTransform,
      parentPivot,
      parentScaleFactor,
    };
  }
  const resolvedParentScaleFactor = parentScaleFactor * (guiNodeData.scale_factor || config.guiNodeDefaultSpecialValues.scale_factor);
  return {
    parentId: guiNodeData.id,
    parentSize: guiNodeData.figma_size || guiNodeData.size,
    parentTransform: resolveLayerAbsoluteTransform(layer),
    parentPivot: guiNodeData.pivot || config.gameObjectDefaultValues.pivot,
    parentScaleFactor: resolvedParentScaleFactor
  };
}

/**
 * Checks whether an empty box is collapsed away.
 * @param layer - Layer.
 * @param guiNodeData - GUI node.
 * @param options - Export options.
 * @returns Whether to skip it.
 */
function shouldSkipEmpty(layer: BoxLayer, guiNodeData: GUINodeData, { collapseEmpty, atRoot }: GUINodeDataExportOptions) {
  if (!atRoot && collapseEmpty) {
    return !guiNodeData.texture && resolveExportChildren(layer).length <= 1;
  }
  return false;
}

/**
 * Checks whether a layer's children export as GUI nodes.
 * @param layer - Layer to check.
 * @param guiNodeData - GUI node.
 * @param options - Export options.
 * @returns Whether the children of the layer can be processed as GUI nodes.
 */
async function canProcessGUIBoxNodeChildren(layer: BoxLayer, guiNodeData: GUINodeData, options: GUINodeDataExportOptions) {
  return hasChildren(layer) && (options.collapseTemplates || !guiNodeData.template || (options.atRoot && options.asTemplate)) && !(await isLayerSprite(layer));
}

/**
 * Processes the children of the layer as GUI nodes.
 * @param layer - Layer to process children for.
 * @param guiNodeData - GUI node data.
 * @param options - GUI node data export options.
 * @param shouldSkip - Whether the layer should be skipped.
 * @returns GUI node data of the children.
 */
async function processGUIBoxNodeChildren(layer: BoxLayer, guiNodeData: GUINodeData, options: GUINodeDataExportOptions, shouldSkip: boolean) {
  const guiNodeChildrenData: GUINodeData[] = [];
  const children = resolveExportChildren(layer);
  for (const child of children) {
    if (canProcessChildLayer(child)) {
      const parentOptions = await generateParentOptions(child, shouldSkip, shouldSkip && options.atRoot, options, guiNodeData, layer);
      const guiNodeChild = await generateGUINodeData(parentOptions);
      guiNodeChildrenData.push(...guiNodeChild);
    }
  }
  return guiNodeChildrenData;
}


/**
 * Checks whether an instance exports its variants.
 * @param layer - Layer.
 * @param guiNodeData - GUI node.
 * @param options - Export options.
 * @returns Whether to export variants.
 */
function canProcessGUIBoxNodeVariants(layer: BoxLayer, guiNodeData: GUINodeData, options: GUINodeDataExportOptions): layer is InstanceNode {
  return !options.collapseTemplates && !options.variantPrefix && !!guiNodeData.export_variants && isFigmaComponentInstance(layer);
}

/**
 * Exports every variant of an instance as GUI nodes.
 * @param layer - Instance.
 * @param guiNodeData - GUI node.
 * @param options - Export options.
 * @param shouldSkip - Whether the node is skipped.
 * @returns GUI nodes.
 */
async function processGUIBoxNodeVariants(layer: InstanceNode, guiNodeData: GUINodeData, options: GUINodeDataExportOptions, shouldSkip: boolean) {
  const variants = extractExportVariants(layer);
  let results: GUINodeData[] = [];
  if (variants) {
    const dataSnapshot = await captureGUINodeDataSnapshot(layer);
    const variantPairs = Object.entries(variants);
    const collectVariant = async (collected: GUINodeData[], variantValue: string) => {
      const variantResults = await processGUIBoxNodeVariant(layer, guiNodeData, options, shouldSkip, variantValue);
      return [ ...collected, ...variantResults ];
    };
    try {
      for (const [variantName, variantValues] of variantPairs) {
        results = await reduceVariantValues(layer, variantName, variantValues, results, collectVariant);
      }
    } finally {
      restoreGUINodeDataSnapshot(layer, dataSnapshot);
    }
  }
  return results;
}

/**
 * Exports an instance's children for the variant value it is switched to.
 * @param layer - Instance switched to the variant value.
 * @param guiNodeData - GUI node.
 * @param options - Export options.
 * @param shouldSkip - Whether the layer is skipped.
 * @param variantValue - Current variant value, used as the id suffix.
 * @returns GUI nodes.
 */
async function processGUIBoxNodeVariant(layer: InstanceNode, guiNodeData: GUINodeData, options: GUINodeDataExportOptions, shouldSkip: boolean, variantValue: string) {
  await tryInferGUINode(layer);
  const variantOptions = { ...options, variantPrefix: variantValue };
  const variantResults = await processGUIBoxNodeChildren(layer, guiNodeData, variantOptions, shouldSkip);
  return variantResults;
}

/**
 * Extracts atlas data from the GUI.
 * @param data - GUI export pipeline data.
 * @param resources - Resources bundled with the GUI.
 * @returns Atlas data.
 */
export async function extractGUIAtlasData(data: GUIExportPipelineData, resources?: PipelineResources): Promise<AtlasLayer[]> {
  if (resources && resources.textures) {
    const { textures } = resources;
    const atlases = reduceAtlasIdsFromResources(textures);
    const atlasLayers = await findAtlases(atlases);
    return atlasLayers;
  }
  return [];
}

/**
 * Converts GUI data into a Spine skeleton.
 * @param guiData - GUI data.
 * @returns Spine data.
 */
export async function exportGUISpineData(guiData: GUIData): Promise<SpineData> {
  const { name, nodes } = guiData;
  const filePath = resolveSpineFilePath();
  const skeleton = resolveSpineSkeletonData(guiData);
  const bones = generateSpineBoneData(nodes);
  const skins = generateSpineSkinData(nodes);
  const slots = generateSpineSlotData(nodes);
  const data: SpineData = { name, skeleton, bones, slots, skins, filePath };
  return data;
}

/**
 * Converts GUI data into PSD layers.
 * @param guiData - GUI data.
 * @returns PSD data.
 */
export async function exportGUIPSDData(guiData: GUIData): Promise<PSDData> {
  const { name, nodes } = guiData;
  const canvasSize = resolvePSDFileSize(guiData);
  const filePath = resolvePSDFilePath();
  const layers = generatePSDLayerData(nodes, canvasSize);
  const data: PSDData = {
    name,
    size: canvasSize,
    layers,
    filePath
  };
  return data;
}

/**
 * Exports bundled GUI resources.
 * @param layer - Layer to export bundled GUI resources from.
 * @returns Exported bundled GUI resources.
 */
export async function exportGUIResources({ layer, parameters: { textAsSprites, collapseTemplates, textureAtlasIds } }: GUIExportPipelineData): Promise<PipelineResources> {
  textAsSprites = textAsSprites || false;
  const skipVariants = collapseTemplates || false;
  const foundResources = await extractGUIResourceData({ layer, skipVariants, textAsSprites, textSpriteDataKey: "defoldGUINode", atlasIds: textureAtlasIds });
  const requiredTextures = textureAtlasIds ? await generateAtlasesTextureData(textureAtlasIds, textAsSprites) : {};
  const textures = { ...foundResources.textures, ...requiredTextures };
  const { fonts, spines } = foundResources;
  const layers = extractLayerData(layer);
  return {
    textures,
    fonts,
    layers,
    spines
  };
}

/**
 * Prepares GUI layers and their templates for the export pipeline.
 * @param layers - GUI layers.
 * @param packOptions - GUI pack options.
 * @returns Pipeline inputs.
 */
export function packGUI(layers: ExportableLayer[], packOptions: GUIPackOptions) {
  const { collapseTemplates, skipTemplateFiles } = packOptions;
  const rootGUI = processRootGUI(layers, packOptions);
  if (!collapseTemplates && !skipTemplateFiles) {
    const childGUITemplates = processChildGUITemplates(layers, packOptions);
    return [...rootGUI, ...childGUITemplates];
  }
  return rootGUI;
}

/**
 * Prepares root GUI layers for the export pipeline.
 * @param layers - GUI layers.
 * @param packOptions - GUI pack options.
 * @returns Pipeline inputs.
 */
function processRootGUI(layers: ExportableLayer[], packOptions: GUIPackOptions): GUIExportPipelineData[] {
  return layers.map((layer) => processRootGUINode(layer, packOptions));
}

/**
 * Prepares the templates inside layers for the export pipeline.
 * @param layers - Layers to search.
 * @param packOptions - GUI pack options.
 * @returns Pipeline inputs.
 */
export function processChildGUITemplates(layers: readonly SceneNode[], packOptions: GUIPackOptions): GUIExportPipelineData[] {
  const templateNodes: GUIExportPipelineData[] = [];
  for (const layer of layers) {
    if (isVisible(layer) && isFigmaBox(layer)) {
      const data = getPluginData(layer, "defoldGUINode");
      if (!data?.exclude) {
        if (isGUITemplate(layer)) {
          const parameters = { ...packOptions, asTemplate: true };
          const template = { layer, parameters };
          templateNodes.push(template);
        }
        const children = resolveExportChildren(layer);
        const childTemplateNodes = processChildGUITemplates(children, packOptions);
        templateNodes.push(...childTemplateNodes);
      }
    }
  }
  return templateNodes;
}

/**
 * Prepares a GUI layer and its templates for the export pipeline.
 * @param layer - GUI layer.
 * @param packOptions - GUI pack options.
 * @returns Pipeline inputs.
 */
export function packGUINode(layer: ExportableLayer, packOptions: GUIPackOptions) {
  const rootGUI = processRootGUINode(layer, packOptions);
  return rootGUI;
}

/**
 * Prepares a root GUI layer for the export pipeline.
 * @param layer - GUI layer.
 * @param packOptions - GUI pack options.
 * @returns Pipeline input.
 */
function processRootGUINode(layer: ExportableLayer, packOptions: GUIPackOptions): GUIExportPipelineData {
  const { collapseTemplates } = packOptions;
  const asTemplate = !collapseTemplates && !isFigmaSlice(layer) && isGUITemplate(layer);
  const parameters = { ...packOptions, asTemplate };
  return { layer, parameters };
}
